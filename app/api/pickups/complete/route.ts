import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  completeDoorstepCollection,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { authenticateRequest } from "@/lib/server-auth";
import { completePickupSchema } from "@/lib/validations/marketplace";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["COLLECTOR"]);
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

  const parsed = completePickupSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const result = await completeDoorstepCollection({
      postId: parsed.data.postId,
      collectorId: auth.user.id,
      actualWeightKg: parsed.data.actualWeightKg,
      pickupOtp: parsed.data.pickupOtp,
      viewerLat: auth.user.lat,
      viewerLng: auth.user.lng,
    });
    return successResponse(result);
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to complete pickup:", getErrorMessage(error));
    return errorResponse(
      "COMPLETE_PICKUP_FAILED",
      "Unable to complete pickup.",
      500,
    );
  }
}
