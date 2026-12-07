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
import { adminVerifyCollectorSchema } from "@/lib/validations/marketplace";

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

  const parsed = adminVerifyCollectorSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  if (parsed.data.status === undefined && parsed.data.assignedHubId === undefined) {
    return errorResponse(
      "EMPTY_UPDATE",
      "Provide verification status or assigned hub.",
      400,
    );
  }

  const { id } = await context.params;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.data.assignedHubId) {
        const hub = await tx.hub.findUnique({
          where: { id: parsed.data.assignedHubId },
          select: { id: true },
        });
        if (!hub) {
          throw new Error("HUB_NOT_FOUND");
        }
      }

      const next = await tx.collectorProfile.update({
        where: { id },
        data: {
          ...(parsed.data.status !== undefined
            ? {
                verificationStatus: parsed.data.status,
                verifiedAt: parsed.data.status === "VERIFIED" ? new Date() : null,
              }
            : {}),
          ...(parsed.data.assignedHubId !== undefined
            ? { assignedHubId: parsed.data.assignedHubId }
            : {}),
        },
        include: {
          assignedHub: {
            select: { id: true, name: true, area: true },
          },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action:
            parsed.data.status === "VERIFIED"
              ? "VERIFY_COLLECTOR"
              : parsed.data.status === "REJECTED"
                ? "REJECT_COLLECTOR"
                : "ASSIGN_COLLECTOR_HUB",
          targetType: "COLLECTOR",
          targetId: id,
          meta: {
            userId: next.userId,
            status: parsed.data.status ?? next.verificationStatus,
            assignedHubId: next.assignedHubId,
          },
        },
      });
      return next;
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "collectors" },
    });

    return successResponse({ collector: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "HUB_NOT_FOUND") {
      return errorResponse("NOT_FOUND", "Selected hub was not found.", 404);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse("NOT_FOUND", "Collector profile not found.", 404);
    }
    console.error("Failed to update collector:", getErrorMessage(error));
    return errorResponse(
      "VERIFY_FAILED",
      "Unable to update collector.",
      500,
    );
  }
}
