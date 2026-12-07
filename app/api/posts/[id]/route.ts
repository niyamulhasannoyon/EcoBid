import { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { getUnreadChatCountsByPostIds } from "@/lib/chat-service";
import { prisma } from "@/lib/db";
import {
  getRateAndRewardLookup,
  startPickupForPost,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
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
    const [post, lookup] = await Promise.all([
      prisma.wastePost.findUnique({
        where: { id },
        include: fullPostInclude,
      }),
      getRateAndRewardLookup(),
    ]);
    if (!post) return errorResponse("NOT_FOUND", "Listing not found.", 404);

    if (auth.user.role === "HOUSEHOLD" && post.sellerId !== auth.user.id) {
      return errorResponse(
        "FORBIDDEN",
        "You can only view your own waste listings.",
        403,
      );
    }

    if (
      auth.user.role === "COLLECTOR" &&
      post.status !== "OPEN" &&
      post.assignedCollectorId !== auth.user.id
    ) {
      return errorResponse(
        "FORBIDDEN",
        "You do not have access to this listing.",
        403,
      );
    }

    const unreadChatMap = post.assignedCollectorId
      ? await getUnreadChatCountsByPostIds([post.id], auth.user.id)
      : undefined;

    return successResponse({
      post: serializeWastePost(post, {
        userId: auth.user.id,
        role: auth.user.role,
        lat: auth.user.lat,
        lng: auth.user.lng,
        unreadChatMap,
        lookup,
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
    if (parsed.data.status === "CANCELLED") {
      const existing = await prisma.wastePost.findUnique({
        where: { id },
        select: { id: true, sellerId: true, status: true },
      });

      if (!existing) {
        return errorResponse("NOT_FOUND", "Listing not found.", 404);
      }
      if (existing.sellerId !== auth.user.id) {
        return errorResponse(
          "FORBIDDEN",
          "Only the listing owner can cancel.",
          403,
        );
      }
      if (
        existing.status !== "OPEN" &&
        existing.status !== "COLLECTOR_ASSIGNED"
      ) {
        return errorResponse(
          "INVALID_STATUS",
          "Only open or assigned listings before pickup starts can be cancelled.",
          400,
        );
      }

      const [updated, lookup] = await Promise.all([
        prisma.wastePost.update({
          where: { id },
          data: { status: "CANCELLED" },
          include: fullPostInclude,
        }),
        getRateAndRewardLookup(),
      ]);

      publishRealtimeEvent({
        type: "marketplace:pickup_updated",
        payload: { postId: id, status: "CANCELLED" },
      });

      return successResponse({
        post: serializeWastePost(updated, {
          userId: auth.user.id,
          role: auth.user.role,
          lat: auth.user.lat,
          lng: auth.user.lng,
          lookup,
        }),
      });
    }

    // PICKUP_IN_PROGRESS
    if (auth.user.role !== "COLLECTOR") {
      return errorResponse(
        "FORBIDDEN",
        "Only the assigned collector can start pickup.",
        403,
      );
    }

    const result = await startPickupForPost({
      postId: id,
      collectorId: auth.user.id,
      viewerLat: auth.user.lat,
      viewerLng: auth.user.lng,
    });

    return successResponse(result);
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to update post:", getErrorMessage(error));
    return errorResponse("POST_UPDATE_FAILED", "Unable to update listing.", 500);
  }
}
