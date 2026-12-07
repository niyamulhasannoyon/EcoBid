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
  getRateAndRewardLookup,
  toMarketplaceErrorResponse,
  verifyHubIntakeForPost,
} from "@/lib/marketplace-service";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
import { authenticateRequest } from "@/lib/server-auth";
import { hubVerifyIntakeSchema } from "@/lib/validations/marketplace";

const verifyIntakePayloadSchema = hubVerifyIntakeSchema.extend({
  postId: z.string().trim().min(1, "Post ID is required"),
});

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const [posts, lookup] = await Promise.all([
      prisma.wastePost.findMany({
        where: { status: "COLLECTED" },
        include: fullPostInclude,
        orderBy: { collectedAt: "asc" },
      }),
      getRateAndRewardLookup(),
    ]);

    return successResponse({
      pendingIntakes: posts.map((p) =>
        serializeWastePost(p, {
          userId: auth.user.id,
          role: "ADMIN",
          lookup,
        }),
      ),
    });
  } catch (error) {
    console.error("Failed to fetch pending hub intakes:", getErrorMessage(error));
    return errorResponse(
      "HUB_INTAKES_FETCH_FAILED",
      "Unable to load pending hub drop-offs.",
      500,
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = verifyIntakePayloadSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const result = await verifyHubIntakeForPost({
      postId: parsed.data.postId,
      adminId: auth.user.id,
      hubVerifiedWeightKg: parsed.data.hubVerifiedWeightKg,
      hubId: parsed.data.hubId,
    });
    return successResponse(result);
  } catch (error) {
    const handled = toMarketplaceErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to verify hub intake:", getErrorMessage(error));
    return errorResponse(
      "HUB_VERIFY_FAILED",
      "Unable to confirm hub intake.",
      500,
    );
  }
}
