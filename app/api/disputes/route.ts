import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";
import { createDisputeSchema } from "@/lib/validations/marketplace";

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = createDisputeSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const { postId, reason, details } = parsed.data;
    const post = await prisma.wastePost.findUnique({
      where: { id: postId },
      select: { id: true, sellerId: true, assignedCollectorId: true },
    });

    if (!post) return errorResponse("NOT_FOUND", "Listing not found.", 404);

    const isSeller = post.sellerId === auth.user.id;
    const isCollector = post.assignedCollectorId === auth.user.id;
    if (!isSeller && !isCollector) {
      return errorResponse(
        "FORBIDDEN",
        "Only participants of this transaction can file a dispute.",
        403,
      );
    }

    const dispute = await prisma.dispute.create({
      data: {
        postId,
        reporterId: auth.user.id,
        reason,
        details,
        status: "OPEN",
      },
    });

    return successResponse({ dispute }, 201);
  } catch (error) {
    console.error("Failed to file dispute:", getErrorMessage(error));
    return errorResponse("DISPUTE_FAILED", "Unable to submit dispute.", 500);
  }
}
