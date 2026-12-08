import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { getOrCreateRewardConfig } from "@/lib/rewards-service";
import { authenticateRequest } from "@/lib/server-auth";
import { updateRewardConfigSchema } from "@/lib/validations/rewards";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const config = await getOrCreateRewardConfig();
    return successResponse({
      config: { ...config, updatedAt: config.updatedAt.toISOString() },
    });
  } catch (error) {
    console.error("Failed to fetch reward config:", getErrorMessage(error));
    return errorResponse(
      "CONFIG_FETCH_FAILED",
      "Unable to load reward configuration.",
      500,
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = updateRewardConfigSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const config = await prisma.$transaction(async (tx) => {
      const updated = await tx.rewardConfig.upsert({
        where: { id: "default" },
        update: parsed.data,
        create: { id: "default", ...parsed.data },
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action: "UPDATE_REWARD_CONFIG",
          targetType: "REWARD_CONFIG",
          targetId: "default",
          meta: parsed.data,
        },
      });

      return updated;
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "rewards" },
    });

    return successResponse({
      config: { ...config, updatedAt: config.updatedAt.toISOString() },
    });
  } catch (error) {
    console.error("Failed to update reward config:", getErrorMessage(error));
    return errorResponse(
      "CONFIG_UPDATE_FAILED",
      "Unable to update reward configuration.",
      500,
    );
  }
}
