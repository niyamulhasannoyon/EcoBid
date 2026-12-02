import { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import {
  acceptBidForPost,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { authenticateRequest } from "@/lib/server-auth";

const patchBidSchema = z.object({
  action: z.enum(["ACCEPT", "WITHDRAW"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = patchBidSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id: bidId } = await context.params;

  try {
    const bid = await prisma.bid.findUnique({
      where: { id: bidId },
      select: { id: true, postId: true, recyclerId: true, status: true },
    });

    if (!bid) return errorResponse("NOT_FOUND", "Bid not found.", 404);

    if (parsed.data.action === "WITHDRAW") {
      if (auth.user.role !== "RECYCLER" || bid.recyclerId !== auth.user.id) {
        return errorResponse(
          "FORBIDDEN",
          "Only the bidder can withdraw this offer.",
          403,
        );
      }
      if (bid.status !== "PENDING") {
        return errorResponse(
          "INVALID_STATUS",
          "Only pending offers can be withdrawn.",
          400,
        );
      }
      const updated = await prisma.bid.update({
        where: { id: bidId },
        data: { status: "WITHDRAWN" },
      });
      return successResponse({ bid: updated });
    }

    if (auth.user.role !== "HOUSEHOLD") {
      return errorResponse(
        "FORBIDDEN",
        "Only the household seller can accept an offer.",
        403,
      );
    }

    const result = await acceptBidForPost({
      postId: bid.postId,
      bidId,
      sellerId: auth.user.id,
      viewerLat: auth.user.lat,
      viewerLng: auth.user.lng,
    });

    return successResponse(result);
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to update bid:", getErrorMessage(error));
    return errorResponse("BID_UPDATE_FAILED", "Unable to update offer.", 500);
  }
}
