import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { createNotificationRecord } from "@/lib/community-service";
import { recordBidSystemEvent } from "@/lib/chat-service";
import { prisma } from "@/lib/db";
import { sendPushToUser } from "@/lib/push-notifications";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { authenticateRequest } from "@/lib/server-auth";
import { placeBidSchema } from "@/lib/validations/marketplace";

class BidError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["RECYCLER"]);
  if (auth.error) return auth.error;

  if (auth.rawUser.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended in read-only mode.",
      403,
    );
  }

  if (auth.rawUser.recycler?.verificationStatus !== "VERIFIED") {
    return errorResponse(
      "VERIFICATION_REQUIRED",
      "Your NID verification must be approved before placing bids.",
      403,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = placeBidSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id: postId } = await context.params;
  try {
    const { bid, existed, sellerId, postTitle } = await prisma.$transaction(async (tx) => {
      const post = await tx.wastePost.findUnique({ where: { id: postId } });
      if (!post || post.isHidden) {
        throw new BidError("NOT_FOUND", "Listing not found.", 404);
      }
      if (post.status !== "OPEN") {
        throw new BidError(
          "POST_NOT_OPEN",
          "Bidding is closed for this listing.",
          400,
        );
      }

      const existingBid = await tx.bid.findUnique({
        where: {
          postId_recyclerId: { postId, recyclerId: auth.user.id },
        },
      });

      if (existingBid && existingBid.status === "ACCEPTED") {
        throw new BidError(
          "BID_ALREADY_ACCEPTED",
          "Your bid has already been accepted.",
          400,
        );
      }

      const estimatedTotalBdt =
        Math.round(parsed.data.pricePerKg * post.estimatedWeightKg * 100) / 100;

      const savedBid = await tx.bid.upsert({
        where: {
          postId_recyclerId: { postId, recyclerId: auth.user.id },
        },
        update: {
          pricePerKg: parsed.data.pricePerKg,
          estimatedTotalBdt,
          note: parsed.data.note || null,
          pickupEta: parsed.data.pickupEta || null,
          status: "PENDING",
        },
        create: {
          postId,
          recyclerId: auth.user.id,
          pricePerKg: parsed.data.pricePerKg,
          estimatedTotalBdt,
          note: parsed.data.note || null,
          pickupEta: parsed.data.pickupEta || null,
          status: "PENDING",
        },
      });

      const etaPart = parsed.data.pickupEta ? ` · ETA ${parsed.data.pickupEta}` : "";
      await recordBidSystemEvent(tx, {
        bidId: savedBid.id,
        senderId: auth.user.id,
        body: existingBid
          ? `Offer updated to ৳${parsed.data.pricePerKg}/kg${etaPart}`
          : `Offer placed: ৳${parsed.data.pricePerKg}/kg${etaPart}`,
      });

      await createNotificationRecord(tx, {
        userId: post.sellerId,
        type: "NEW_BID",
        postId,
        bidId: savedBid.id,
        actorId: auth.user.id,
      });

      return {
        bid: savedBid,
        existed: Boolean(existingBid),
        sellerId: post.sellerId,
        postTitle: post.title,
      };
    });

    publishRealtimeEvent({
      type: "marketplace:bid_created",
      payload: { postId, actorId: auth.user.id },
    });
    if (sellerId && sellerId !== auth.user.id) {
      publishRealtimeEvent({
        type: "notifications:new",
        payload: { userId: sellerId },
      });
      void sendPushToUser({
        userId: sellerId,
        title: "New Bid Received",
        body: `${auth.user.fullName} bid ৳${parsed.data.pricePerKg}/kg on "${postTitle}"`,
        url: `/dashboard/household/posts/${postId}`,
        data: { type: "NEW_BID", postId },
      });
    }
    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "overview" },
    });

    return successResponse({ bid }, existed ? 200 : 201);
  } catch (error) {
    if (error instanceof BidError) {
      return errorResponse(error.code, error.message, error.status);
    }
    console.error("Failed to place bid:", getErrorMessage(error));
    return errorResponse("BID_FAILED", "Unable to submit bid right now.", 500);
  }
}
