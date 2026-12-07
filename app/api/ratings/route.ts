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
import { createRatingSchema } from "@/lib/validations/marketplace";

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

  const parsed = createRatingSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const { postId, score, comment } = parsed.data;
    const post = await prisma.wastePost.findUnique({
      where: { id: postId },
      select: {
        id: true,
        sellerId: true,
        assignedCollectorId: true,
        status: true,
      },
    });

    if (!post || !post.assignedCollectorId) {
      return errorResponse("NOT_FOUND", "Completed listing not found.", 404);
    }

    if (post.status !== "COLLECTED" && post.status !== "COMPLETED") {
      return errorResponse(
        "INVALID_STATUS",
        "You can rate only after the pickup handover is completed.",
        400,
      );
    }

    const isSeller = post.sellerId === auth.user.id;
    const isCollector = post.assignedCollectorId === auth.user.id;
    if (!isSeller && !isCollector) {
      return errorResponse(
        "FORBIDDEN",
        "Only participants of this pickup can leave a rating.",
        403,
      );
    }

    const toUserId = isSeller ? post.assignedCollectorId : post.sellerId;

    const rating = await prisma.$transaction(async (tx) => {
      const created = await tx.rating.create({
        data: {
          postId,
          fromUserId: auth.user.id,
          toUserId,
          score,
          comment: comment || null,
        },
      });

      const agg = await tx.rating.aggregate({
        where: { toUserId },
        _avg: { score: true },
        _count: { score: true },
      });

      await tx.user.update({
        where: { id: toUserId },
        data: {
          ratingAvg: Math.round((agg._avg.score ?? 0) * 10) / 10,
          ratingCount: agg._count.score,
        },
      });

      return created;
    });

    return successResponse({ rating }, 201);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse(
        "ALREADY_RATED",
        "You have already submitted a rating for this pickup.",
        409,
      );
    }
    console.error("Failed to create rating:", getErrorMessage(error));
    return errorResponse("RATING_FAILED", "Unable to submit rating.", 500);
  }
}
