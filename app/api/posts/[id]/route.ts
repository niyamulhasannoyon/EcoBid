import { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { getUnreadChatCountsByBidIds, recordBidSystemEvent } from "@/lib/chat-service";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
import { sendPushToUser } from "@/lib/push-notifications";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { authenticateRequest } from "@/lib/server-auth";

const patchPostSchema = z.object({
  status: z.enum(["CANCELLED", "PICKUP_IN_PROGRESS"]),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const post = await prisma.wastePost.findUnique({
      where: { id },
      include: fullPostInclude,
    });
    if (!post) return errorResponse("NOT_FOUND", "Listing not found.", 404);

    // Legacy full-post detail endpoint stays owner-scoped for HOUSEHOLD (exposes full bids & OTP);
    // cross-user post inspection uses GET /api/community/posts/[id] via serializeFeedPost().
    if (auth.user.role === "HOUSEHOLD" && post.sellerId !== auth.user.id) {
      return errorResponse(
        "FORBIDDEN",
        "You can only view your own waste listings.",
        403,
      );
    }

    if (
      auth.user.role === "RECYCLER" &&
      post.status !== "OPEN" &&
      post.acceptedBid?.recyclerId !== auth.user.id &&
      !post.bids.some((b) => b.recyclerId === auth.user.id)
    ) {
      return errorResponse(
        "FORBIDDEN",
        "You do not have access to this listing.",
        403,
      );
    }

    const relevantBidIds =
      auth.user.role === "HOUSEHOLD"
        ? post.bids.map((b) => b.id)
        : post.bids
            .filter((b) => b.recyclerId === auth.user.id)
            .map((b) => b.id);
    const unreadChatMap = await getUnreadChatCountsByBidIds(
      relevantBidIds,
      auth.user.id,
    );

    return successResponse({
      post: serializeWastePost(post, {
        userId: auth.user.id,
        lat: auth.user.lat,
        lng: auth.user.lng,
        unreadChatMap,
      }),
    });
  } catch (error) {
    console.error("Failed to fetch post:", getErrorMessage(error));
    return errorResponse("POST_FETCH_FAILED", "Unable to load listing.", 500);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request);
  if (auth.error) return auth.error;

  if (auth.rawUser.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended in read-only mode.",
      403,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = patchPostSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const existing = await prisma.wastePost.findUnique({
      where: { id },
      include: { acceptedBid: true },
    });

    if (!existing) return errorResponse("NOT_FOUND", "Listing not found.", 404);

    if (parsed.data.status === "CANCELLED") {
      if (existing.sellerId !== auth.user.id) {
        return errorResponse("FORBIDDEN", "Only the listing owner can cancel.", 403);
      }
      if (existing.status !== "OPEN") {
        return errorResponse(
          "INVALID_STATUS",
          "Only open listings can be cancelled.",
          400,
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.bid.updateMany({
          where: { postId: id, status: "PENDING" },
          data: { status: "REJECTED" },
        });
        return tx.wastePost.update({
          where: { id },
          data: { status: "CANCELLED" },
          include: fullPostInclude,
        });
      });

      return successResponse({
        post: serializeWastePost(updated, {
          userId: auth.user.id,
          lat: auth.user.lat,
          lng: auth.user.lng,
        }),
      });
    }

    // PICKUP_IN_PROGRESS
    if (
      auth.user.role !== "RECYCLER" ||
      existing.acceptedBid?.recyclerId !== auth.user.id
    ) {
      return errorResponse(
        "FORBIDDEN",
        "Only the accepted recycler can start pickup.",
        403,
      );
    }
    if (existing.status !== "BID_ACCEPTED") {
      return errorResponse(
        "INVALID_STATUS",
        "Pickup can only start after a bid is accepted.",
        400,
      );
    }

    const updated = await prisma.wastePost.update({
      where: { id },
      data: { status: "PICKUP_IN_PROGRESS" },
      include: fullPostInclude,
    });

    if (existing.acceptedBid) {
      await recordBidSystemEvent(prisma, {
        bidId: existing.acceptedBid.id,
        senderId: auth.user.id,
        body: "Pickup started — recycler is on the way",
      });
    }

    publishRealtimeEvent({
      type: "marketplace:pickup_updated",
      payload: { postId: id, status: "PICKUP_IN_PROGRESS" },
    });

    if (updated.sellerId !== auth.user.id) {
      void sendPushToUser({
        userId: updated.sellerId,
        title: "Pickup In Progress",
        body: `${auth.user.fullName} is on the way to pick up "${updated.title}".`,
        url: `/dashboard/household/posts/${id}`,
        data: { type: "PICKUP_IN_PROGRESS", postId: id },
      });
    }

    return successResponse({
      post: serializeWastePost(updated, {
        userId: auth.user.id,
        lat: auth.user.lat,
        lng: auth.user.lng,
      }),
    });
  } catch (error) {
    console.error("Failed to update post:", getErrorMessage(error));
    return errorResponse("POST_UPDATE_FAILED", "Unable to update listing.", 500);
  }
}
