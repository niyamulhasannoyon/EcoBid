import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  acceptBidForPost,
  toMarketplaceErrorResponse,
} from "@/lib/marketplace-service";
import { authenticateRequest } from "@/lib/server-auth";
import { acceptBidSchema } from "@/lib/validations/marketplace";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = acceptBidSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id: postId } = await context.params;
  try {
    const result = await acceptBidForPost({
      postId,
      bidId: parsed.data.bidId,
      sellerId: auth.user.id,
      viewerLat: auth.user.lat,
      viewerLng: auth.user.lng,
    });

    return successResponse(result);
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to accept bid:", getErrorMessage(error));
    return errorResponse("ACCEPT_BID_FAILED", "Unable to accept bid.", 500);
  }
}
