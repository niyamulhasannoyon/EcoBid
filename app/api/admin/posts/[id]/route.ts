import { Prisma, WasteCategory } from "@prisma/client";
import { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { authenticateRequest } from "@/lib/server-auth";
import { normalizeWhitespace } from "@/lib/validations/auth";

const patchPostSchema = z.object({
  status: z.enum(["OPEN", "CANCELLED"]).optional(),
  isHidden: z.boolean().optional(),
  title: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3).max(120))
    .optional(),
  description: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3).max(1500))
    .optional(),
  category: z
    .enum(["PLASTIC", "PAPER_CARDBOARD", "METAL_IRON", "GLASS", "E_WASTE"])
    .optional(),
  estimatedWeightKg: z.coerce.number().positive().max(100000).optional(),
  area: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2).max(100))
    .optional(),
  pickupWindow: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2).max(100))
    .optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const post = await prisma.wastePost.findUnique({
      where: { id },
      include: {
        seller: {
          select: { id: true, fullName: true, phone: true, area: true },
        },
        assignedCollector: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            collector: { select: { businessName: true } },
          },
        },
        assignedHub: {
          select: { id: true, name: true, area: true },
        },
        collectionRecord: true,
        comments: {
          orderBy: { createdAt: "desc" },
          include: {
            author: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                role: true,
                isSuspended: true,
              },
            },
          },
        },
        likes: {
          orderBy: { createdAt: "desc" },
          include: {
            user: {
              select: { id: true, fullName: true, phone: true, role: true },
            },
          },
        },
        saves: {
          orderBy: { createdAt: "desc" },
          include: {
            user: {
              select: { id: true, fullName: true, phone: true, role: true },
            },
          },
        },
      },
    });

    if (!post) {
      return errorResponse("NOT_FOUND", "Waste post not found.", 404);
    }

    return successResponse({
      post: {
        id: post.id,
        title: post.title,
        description: post.description,
        category: post.category,
        estimatedWeightKg: post.estimatedWeightKg,
        area: post.area,
        address: post.address,
        pickupWindow: post.pickupWindow,
        status: post.status,
        isHidden: post.isHidden,
        likeCount: post.likeCount,
        commentCount: post.commentCount,
        photos: post.photos,
        createdAt: post.createdAt.toISOString(),
        seller: post.seller,
        assignedCollector: post.assignedCollector,
        assignedHub: post.assignedHub,
        collectionRecord: post.collectionRecord
          ? {
              ...post.collectionRecord,
              otpVerifiedAt: post.collectionRecord.otpVerifiedAt.toISOString(),
              hubVerifiedAt:
                post.collectionRecord.hubVerifiedAt?.toISOString() ?? null,
              createdAt: post.collectionRecord.createdAt.toISOString(),
            }
          : null,
        comments: post.comments.map((c) => ({
          id: c.id,
          parentId: c.parentId,
          body: c.body,
          status: c.status,
          likeCount: c.likeCount,
          editedAt: c.editedAt?.toISOString() ?? null,
          createdAt: c.createdAt.toISOString(),
          author: c.author,
        })),
        likes: post.likes.map((l) => ({
          id: l.id,
          createdAt: l.createdAt.toISOString(),
          user: l.user,
        })),
        saves: post.saves.map((s) => ({
          id: s.id,
          createdAt: s.createdAt.toISOString(),
          user: s.user,
        })),
      },
    });
  } catch (error) {
    console.error("Failed to fetch post detail:", getErrorMessage(error));
    return errorResponse("POST_FETCH_FAILED", "Unable to load post details.", 500);
  }
}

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
      select: { id: true, status: true, isHidden: true },
    });
    if (!existing) {
      return errorResponse("NOT_FOUND", "Waste post not found.", 404);
    }

    if (
      parsed.data.status !== undefined &&
      existing.status === "COMPLETED"
    ) {
      return errorResponse(
        "INVALID_STATE",
        "Completed posts cannot change status.",
        409,
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.wastePost.update({
        where: { id },
        data: {
          ...(parsed.data.status !== undefined
            ? { status: parsed.data.status }
            : {}),
          ...(parsed.data.isHidden !== undefined
            ? { isHidden: parsed.data.isHidden }
            : {}),
          ...(parsed.data.title !== undefined
            ? { title: parsed.data.title }
            : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description }
            : {}),
          ...(parsed.data.category !== undefined
            ? { category: parsed.data.category as WasteCategory }
            : {}),
          ...(parsed.data.estimatedWeightKg !== undefined
            ? { estimatedWeightKg: parsed.data.estimatedWeightKg }
            : {}),
          ...(parsed.data.area !== undefined ? { area: parsed.data.area } : {}),
          ...(parsed.data.pickupWindow !== undefined
            ? { pickupWindow: parsed.data.pickupWindow }
            : {}),
        },
        select: {
          id: true,
          status: true,
          isHidden: true,
          title: true,
          description: true,
          category: true,
          estimatedWeightKg: true,
          area: true,
          pickupWindow: true,
        },
      });

      const action =
        parsed.data.isHidden === true
          ? "ADMIN_HIDE_POST"
          : parsed.data.isHidden === false
            ? "ADMIN_UNHIDE_POST"
            : parsed.data.status === "CANCELLED"
              ? "ADMIN_CANCEL_POST"
              : parsed.data.status === "OPEN"
                ? "ADMIN_REOPEN_POST"
                : "ADMIN_EDIT_POST";

      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action,
          targetType: "POST",
          targetId: id,
          meta: {
            changes: parsed.data,
            previousStatus: existing.status,
            previousHidden: existing.isHidden,
          },
        },
      });
      return next;
    });

    publishRealtimeEvent({
      type: "community:post_updated",
      payload: { postId: id, status: updated.status },
    });
    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "posts" },
    });

    return successResponse({ post: updated });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return errorResponse("NOT_FOUND", "Waste post not found.", 404);
    }
    console.error("Failed to update post:", getErrorMessage(error));
    return errorResponse("POST_UPDATE_FAILED", "Unable to update waste post.", 500);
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
    const existing = await prisma.wastePost.findUnique({
      where: { id },
      select: { id: true, title: true, sellerId: true, status: true },
    });
    if (!existing) {
      return errorResponse("NOT_FOUND", "Waste post not found.", 404);
    }

    await prisma.$transaction(async (tx) => {
      await tx.wastePost.delete({ where: { id } });
      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action: "ADMIN_DELETE_POST",
          targetType: "POST",
          targetId: id,
          meta: {
            title: existing.title,
            sellerId: existing.sellerId,
            status: existing.status,
          },
        },
      });
    });

    publishRealtimeEvent({
      type: "community:post_deleted",
      payload: { postId: id },
    });
    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "posts" },
    });

    return successResponse({ deleted: true, id });
  } catch (error) {
    console.error("Failed to delete post:", getErrorMessage(error));
    return errorResponse("POST_DELETE_FAILED", "Unable to delete waste post.", 500);
  }
}
