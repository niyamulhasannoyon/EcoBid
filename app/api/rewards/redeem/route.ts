import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  redeemRewardBenefit,
  RewardsServiceError,
} from "@/lib/rewards-service";
import { authenticateRequest } from "@/lib/server-auth";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { redeemBenefitSchema } from "@/lib/validations/rewards";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "COLLECTOR"]);
  if (auth.error) return auth.error;

  if (auth.rawUser.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended in read-only mode.",
      403,
    );
  }

  const rl = await checkRateLimit({
    key: `rewards:redeem:${auth.user.id}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "Too many reward redemption attempts. Please wait a few minutes and try again.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = redeemBenefitSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const result = await redeemRewardBenefit({
      userId: auth.user.id,
      benefitId: parsed.data.benefitId,
      payoutAccount: parsed.data.payoutAccount,
    });
    return successResponse(
      {
        redemption: {
          ...result.redemption,
          processedAt: result.redemption.processedAt
            ? result.redemption.processedAt.toISOString()
            : null,
          createdAt: result.redemption.createdAt.toISOString(),
          updatedAt: result.redemption.updatedAt.toISOString(),
        },
        rewardPoints: result.balanceAfter,
      },
      201,
    );
  } catch (error) {
    if (error instanceof RewardsServiceError) {
      return errorResponse(error.code, error.message, error.status);
    }
    console.error("Failed to redeem benefit:", getErrorMessage(error));
    return errorResponse(
      "REDEEM_FAILED",
      "Unable to process reward redemption.",
      500,
    );
  }
}
