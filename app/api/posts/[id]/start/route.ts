import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import {
  startPickupForPost,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { authenticateRequest } from "@/lib/server-auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["COLLECTOR"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;

  try {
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
    console.error("Failed to start pickup:", getErrorMessage(error));
    return errorResponse(
      "START_PICKUP_FAILED",
      "Unable to start this pickup right now.",
      500,
    );
  }
}
