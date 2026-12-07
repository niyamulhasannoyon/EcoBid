import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  processRewardRedemption,
  RewardsServiceError,
} from "@/lib/rewards-service";
import { authenticateRequest } from "@/lib/server-auth";
import { processRedemptionSchema } from "@/lib/validations/rewards";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = processRedemptionSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const updated = await processRewardRedemption({
      redemptionId: id,
      adminId: auth.user.id,
      status: parsed.data.status,
      adminNote: parsed.data.adminNote,
    });

    return successResponse({
      redemption: {
        ...updated,
        processedAt: updated.processedAt
          ? updated.processedAt.toISOString()
          : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof RewardsServiceError) {
      return errorResponse(error.code, error.message, error.status);
    }
    console.error("Failed to process redemption:", getErrorMessage(error));
    return errorResponse(
      "REDEMPTION_PROCESS_FAILED",
      "Unable to update redemption.",
      500,
    );
  }
}
