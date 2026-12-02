import { randomInt } from "node:crypto";
import type { PaymentMethod } from "@prisma/client";
import { errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
import type { WastePostItem } from "@/types/marketplace";

class MarketplaceServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function toMarketplaceErrorResponse(error: unknown) {
  if (error instanceof MarketplaceServiceError) {
    return errorResponse(error.code, error.message, error.status, error.fieldErrors);
  }
  return null;
}

export async function acceptBidForPost(params: {
  postId: string;
  bidId: string;
  sellerId: string;
  viewerLat?: number | null;
  viewerLng?: number | null;
}): Promise<{ post: WastePostItem; pickupOtp: string }> {
  const { postId, bidId, sellerId, viewerLat, viewerLng } = params;
  const pickupOtp = String(randomInt(1000, 10000));

  const updatedPost = await prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      select: { id: true, sellerId: true, status: true },
    });

    if (!post) {
      throw new MarketplaceServiceError("NOT_FOUND", "Listing not found.", 404);
    }

    if (post.sellerId !== sellerId) {
      throw new MarketplaceServiceError(
        "FORBIDDEN",
        "Only the household seller can accept an offer.",
        403,
      );
    }

    const bid = await tx.bid.findUnique({
      where: { id: bidId },
      select: { id: true, postId: true, status: true },
    });

    if (!bid || bid.postId !== postId) {
      throw new MarketplaceServiceError("NOT_FOUND", "Bid not found for this listing.", 404);
    }

    if (post.status !== "OPEN" || bid.status !== "PENDING") {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "This offer can no longer be accepted.",
        409,
      );
    }

    // Atomic conditional transition prevents concurrent double-acceptance races
    const postClaim = await tx.wastePost.updateMany({
      where: { id: postId, sellerId, status: "OPEN" },
      data: {
        status: "BID_ACCEPTED",
        acceptedBidId: bidId,
        pickupOtp,
      },
    });

    if (postClaim.count !== 1) {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "This listing was already accepted or closed.",
        409,
      );
    }

    const bidClaim = await tx.bid.updateMany({
      where: { id: bidId, postId, status: "PENDING" },
      data: { status: "ACCEPTED" },
    });

    if (bidClaim.count !== 1) {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "This bid is no longer pending.",
        409,
      );
    }

    await tx.bid.updateMany({
      where: {
        postId,
        id: { not: bidId },
        status: "PENDING",
      },
      data: { status: "REJECTED" },
    });

    return tx.wastePost.findUniqueOrThrow({
      where: { id: postId },
      include: fullPostInclude,
    });
  });

  return {
    post: serializeWastePost(updatedPost, {
      userId: sellerId,
      lat: viewerLat,
      lng: viewerLng,
    }),
    pickupOtp,
  };
}

export async function completePickupForPost(params: {
  postId: string;
  recyclerId: string;
  actualWeightKg: number;
  paymentMethod: PaymentMethod;
  pickupOtp: string;
  viewerLat?: number | null;
  viewerLng?: number | null;
}): Promise<WastePostItem> {
  const {
    postId,
    recyclerId,
    actualWeightKg,
    paymentMethod,
    pickupOtp,
    viewerLat,
    viewerLng,
  } = params;

  const updatedPost = await prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      include: { acceptedBid: true, transaction: true },
    });

    if (!post || !post.acceptedBid) {
      throw new MarketplaceServiceError(
        "NOT_FOUND",
        "Accepted pickup listing not found.",
        404,
      );
    }

    if (post.acceptedBid.recyclerId !== recyclerId) {
      throw new MarketplaceServiceError(
        "FORBIDDEN",
        "You are not assigned to this pickup.",
        403,
      );
    }

    if (post.transaction) {
      throw new MarketplaceServiceError(
        "ALREADY_COMPLETED",
        "Pickup transaction has already been recorded.",
        409,
      );
    }

    if (
      post.status !== "BID_ACCEPTED" &&
      post.status !== "PICKUP_IN_PROGRESS"
    ) {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "This pickup cannot be completed in its current status.",
        400,
      );
    }

    if (!post.pickupOtp || post.pickupOtp !== pickupOtp) {
      throw new MarketplaceServiceError(
        "INVALID_OTP",
        "Incorrect 4-digit OTP. Ask the household seller for the pickup code.",
        400,
        { pickupOtp: ["Incorrect 4-digit OTP"] },
      );
    }

    // Atomic state transition prevents concurrent duplicate completions
    const claimed = await tx.wastePost.updateMany({
      where: {
        id: postId,
        status: { in: ["BID_ACCEPTED", "PICKUP_IN_PROGRESS"] },
      },
      data: { status: "COMPLETED" },
    });

    if (claimed.count !== 1) {
      throw new MarketplaceServiceError(
        "ALREADY_COMPLETED",
        "Pickup transaction has already been completed.",
        409,
      );
    }

    const pricePerKg = post.acceptedBid.pricePerKg;
    const totalAmountBdt = Math.round(actualWeightKg * pricePerKg * 100) / 100;
    const now = new Date();

    await tx.pickupTransaction.create({
      data: {
        postId: post.id,
        bidId: post.acceptedBid.id,
        actualWeightKg,
        pricePerKg,
        totalAmountBdt,
        paymentMethod,
        otpVerifiedAt: now,
        completedAt: now,
      },
    });

    return tx.wastePost.findUniqueOrThrow({
      where: { id: post.id },
      include: fullPostInclude,
    });
  });

  return serializeWastePost(updatedPost, {
    userId: recyclerId,
    lat: viewerLat,
    lng: viewerLng,
  });
}
