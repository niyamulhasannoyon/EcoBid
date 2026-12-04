import { randomInt } from "node:crypto";
import type { PaymentMethod } from "@prisma/client";
import { errorResponse } from "@/lib/api-response";
import { createNotificationRecord } from "@/lib/community-service";
import { recordBidSystemEvent } from "@/lib/chat-service";
import { prisma } from "@/lib/db";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
import { sendPushToUser } from "@/lib/push-notifications";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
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
      select: { id: true, postId: true, recyclerId: true, status: true },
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
        otpFailedAttempts: 0,
        otpLockedUntil: null,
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

    await recordBidSystemEvent(tx, {
      bidId,
      senderId: sellerId,
      body: "Offer accepted · Pickup OTP ready",
    });

    await createNotificationRecord(tx, {
      userId: bid.recyclerId,
      type: "BID_ACCEPTED",
      postId,
      bidId,
      actorId: sellerId,
    });

    return tx.wastePost.findUniqueOrThrow({
      where: { id: postId },
      include: fullPostInclude,
    });
  });

  publishRealtimeEvent({
    type: "marketplace:bid_accepted",
    payload: {
      postId,
      acceptedBidId: bidId,
      householdId: sellerId,
      recyclerId: updatedPost.acceptedBid?.recyclerId ?? "",
    },
  });
  publishRealtimeEvent({
    type: "community:post_updated",
    payload: { postId, status: updatedPost.status },
  });
  if (updatedPost.acceptedBid?.recyclerId) {
    publishRealtimeEvent({
      type: "notifications:new",
      payload: { userId: updatedPost.acceptedBid.recyclerId },
    });
    void sendPushToUser({
      userId: updatedPost.acceptedBid.recyclerId,
      title: "Bid Accepted!",
      body: `Your ৳${updatedPost.acceptedBid.pricePerKg}/kg offer for "${updatedPost.title}" was accepted. Pickup: ${updatedPost.pickupWindow} (${updatedPost.area}).`,
      url: "/dashboard/recycler",
      data: { type: "BID_ACCEPTED", postId },
    });
  }
  publishRealtimeEvent({
    type: "admin:updated",
    payload: { scope: "overview" },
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

const MAX_OTP_ATTEMPTS = 5;
const OTP_LOCK_MINUTES = 15;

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

  const outcome = await prisma.$transaction(async (tx) => {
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

    const now = new Date();
    if (post.otpLockedUntil && post.otpLockedUntil > now) {
      return {
        status: "OTP_LOCKED" as const,
        lockedUntil: post.otpLockedUntil,
      };
    }

    if (!post.pickupOtp || post.pickupOtp !== pickupOtp) {
      // If a previous lockout has expired, reset counter before incrementing
      const lockExpired =
        post.otpLockedUntil !== null && post.otpLockedUntil <= now;
      const incremented = await tx.wastePost.update({
        where: { id: postId },
        data: lockExpired
          ? { otpFailedAttempts: 1, otpLockedUntil: null }
          : { otpFailedAttempts: { increment: 1 } },
        select: { otpFailedAttempts: true },
      });

      if (incremented.otpFailedAttempts >= MAX_OTP_ATTEMPTS) {
        const lockedUntil = new Date(
          now.getTime() + OTP_LOCK_MINUTES * 60 * 1000,
        );
        await tx.wastePost.update({
          where: { id: postId },
          data: { otpLockedUntil: lockedUntil },
        });
        return {
          status: "OTP_LOCKED" as const,
          lockedUntil,
        };
      }

      return {
        status: "INVALID_OTP" as const,
        attemptsRemaining: Math.max(
          0,
          MAX_OTP_ATTEMPTS - incremented.otpFailedAttempts,
        ),
      };
    }

    // Atomic state transition prevents concurrent duplicate completions
    const claimed = await tx.wastePost.updateMany({
      where: {
        id: postId,
        status: { in: ["BID_ACCEPTED", "PICKUP_IN_PROGRESS"] },
      },
      data: {
        status: "COMPLETED",
        otpFailedAttempts: 0,
        otpLockedUntil: null,
      },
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

    await recordBidSystemEvent(tx, {
      bidId: post.acceptedBid.id,
      senderId: recyclerId,
      body: `Pickup verified & settled (৳${totalAmountBdt})`,
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "POST_SOLD",
      postId: post.id,
      bidId: post.acceptedBid.id,
      actorId: recyclerId,
    });

    const completed = await tx.wastePost.findUniqueOrThrow({
      where: { id: post.id },
      include: fullPostInclude,
    });

    return {
      status: "COMPLETED" as const,
      post: completed,
    };
  });

  if (outcome.status === "OTP_LOCKED") {
    const minutesLeft = Math.max(
      1,
      Math.ceil((outcome.lockedUntil.getTime() - Date.now()) / 60_000),
    );
    throw new MarketplaceServiceError(
      "OTP_LOCKED",
      `Too many incorrect OTP attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? "" : "s"}.`,
      429,
      { pickupOtp: ["OTP verification temporarily locked"] },
    );
  }

  if (outcome.status === "INVALID_OTP") {
    throw new MarketplaceServiceError(
      "INVALID_OTP",
      `Incorrect 4-digit OTP. ${outcome.attemptsRemaining} attempt${outcome.attemptsRemaining === 1 ? "" : "s"} remaining before 15-minute lock.`,
      400,
      { pickupOtp: ["Incorrect 4-digit OTP"] },
    );
  }

  publishRealtimeEvent({
    type: "marketplace:pickup_updated",
    payload: { postId, status: "COMPLETED" },
  });
  publishRealtimeEvent({
    type: "community:post_updated",
    payload: { postId, status: "COMPLETED" },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: outcome.post.sellerId },
  });
  const settledAmount = outcome.post.transaction
    ? ` (৳${outcome.post.transaction.totalAmountBdt})`
    : "";
  void sendPushToUser({
    userId: outcome.post.sellerId,
    title: "Pickup Completed",
    body: `Pickup for "${outcome.post.title}" is completed & settled${settledAmount}.`,
    url: `/dashboard/household/posts/${postId}`,
    data: { type: "POST_SOLD", postId },
  });
  publishRealtimeEvent({
    type: "admin:updated",
    payload: { scope: "overview" },
  });

  return serializeWastePost(outcome.post, {
    userId: recyclerId,
    lat: viewerLat,
    lng: viewerLng,
  });
}
