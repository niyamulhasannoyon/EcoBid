import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  completePickupForPost,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { authenticateRequest } from "@/lib/server-auth";
import { completePickupSchema } from "@/lib/validations/marketplace";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["RECYCLER"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = completePickupSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const { postId, actualWeightKg, paymentMethod, pickupOtp } = parsed.data;
    const post = await completePickupForPost({
      postId,
      recyclerId: auth.user.id,
      actualWeightKg,
      paymentMethod,
      pickupOtp,
      viewerLat: auth.user.lat,
      viewerLng: auth.user.lng,
    });

    return successResponse({ post });
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to complete pickup:", getErrorMessage(error));
    return errorResponse(
      "PICKUP_COMPLETE_FAILED",
      "Unable to verify OTP and complete pickup.",
      500,
    );
  }
}
