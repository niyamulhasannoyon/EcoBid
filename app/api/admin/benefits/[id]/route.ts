import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { authenticateRequest } from "@/lib/server-auth";
import { updateBenefitSchema } from "@/lib/validations/rewards";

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

  const parsed = updateBenefitSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const updated = await prisma.rewardBenefit.update({
      where: { id },
      data: parsed.data,
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "rewards" },
    });

    return successResponse({
      benefit: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse("NOT_FOUND", "Benefit not found.", 404);
    }
    console.error("Failed to update benefit:", getErrorMessage(error));
    return errorResponse(
      "BENEFIT_UPDATE_FAILED",
      "Unable to update reward benefit.",
      500,
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    await prisma.rewardBenefit.update({
      where: { id },
      data: { isActive: false },
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "rewards" },
    });

    return successResponse({ deactivated: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse("NOT_FOUND", "Benefit not found.", 404);
    }
    console.error("Failed to deactivate benefit:", getErrorMessage(error));
    return errorResponse(
      "BENEFIT_DELETE_FAILED",
      "Unable to deactivate reward benefit.",
      500,
    );
  }
}
