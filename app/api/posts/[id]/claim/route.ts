import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import {
  claimPickupForPost,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { authenticateRequest } from "@/lib/server-auth";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["COLLECTOR"]);
  if (auth.error) return auth.error;

  const rl = await checkRateLimit({
    key: `pickup:claim:${auth.user.id}`,
    limit: 20,
    windowMs: 5 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "Too many pickup claim attempts. Please wait a moment and try again.",
    );
  }

  const { id } = await context.params;

  try {
    const result = await claimPickupForPost({
      postId: id,
      collectorId: auth.user.id,
      viewerLat: auth.user.lat,
      viewerLng: auth.user.lng,
    });
    return successResponse(result);
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to claim pickup:", getErrorMessage(error));
    return errorResponse(
      "CLAIM_PICKUP_FAILED",
      "Unable to accept this pickup right now.",
      500,
    );
  }
}
