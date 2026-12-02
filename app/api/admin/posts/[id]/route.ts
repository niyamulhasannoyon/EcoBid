import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

const patchPostSchema = z.object({
  status: z.enum(["OPEN", "CANCELLED"]),
});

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

  const parsed = patchPostSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const existing = await prisma.wastePost.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) {
      return errorResponse("NOT_FOUND", "Waste post not found.", 404);
    }

    if (existing.status === "COMPLETED") {
      return errorResponse(
        "INVALID_STATE",
        "Completed posts cannot be modified.",
        409,
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.wastePost.update({
        where: { id },
        data: { status: parsed.data.status },
        select: { id: true, status: true },
      });
      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action:
            parsed.data.status === "CANCELLED"
              ? "ADMIN_CANCEL_POST"
              : "ADMIN_REOPEN_POST",
          targetType: "POST",
          targetId: id,
          meta: { previousStatus: existing.status, nextStatus: parsed.data.status },
        },
      });
      return next;
    });

    return successResponse({ post: updated });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse("NOT_FOUND", "Waste post not found.", 404);
    }
    console.error("Failed to update post status:", getErrorMessage(error));
    return errorResponse("POST_UPDATE_FAILED", "Unable to update waste post.", 500);
  }
}
