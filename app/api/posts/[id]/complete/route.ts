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
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { completePostPickupSchema } from "@/lib/validations/marketplace";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["COLLECTOR"]);
  if (auth.error) return auth.error;

  if (auth.rawUser.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended in read-only mode.",
      403,
    );
  }

  const { id } = await context.params;
  const rl = await checkRateLimit({
    key: `pickup:complete:${auth.user.id}:${id}`,
    limit: 8,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "Too many pickup completion attempts. Please wait a few minutes and try again.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = completePostPickupSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const result = await completeDoorstepCollection({
      postId: id,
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
    console.error("Failed to complete doorstep collection:", getErrorMessage(error));
    return errorResponse(
      "COMPLETE_PICKUP_FAILED",
      "Unable to complete pickup handover.",
      500,
    );
  }
}
