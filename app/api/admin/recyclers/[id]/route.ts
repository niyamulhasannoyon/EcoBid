import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";
import { adminVerifyRecyclerSchema } from "@/lib/validations/marketplace";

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

  const parsed = adminVerifyRecyclerSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.recyclerProfile.update({
        where: { id },
        data: {
          verificationStatus: parsed.data.status,
          verifiedAt: parsed.data.status === "VERIFIED" ? new Date() : null,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action:
            parsed.data.status === "VERIFIED"
              ? "VERIFY_RECYCLER"
              : "REJECT_RECYCLER",
          targetType: "RECYCLER",
          targetId: id,
          meta: { userId: next.userId, status: parsed.data.status },
        },
      });
      return next;
    });

    return successResponse({ recycler: updated });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse("NOT_FOUND", "Recycler profile not found.", 404);
    }
    console.error("Failed to verify recycler:", getErrorMessage(error));
    return errorResponse(
      "VERIFY_FAILED",
      "Unable to update verification status.",
      500,
    );
  }
}
