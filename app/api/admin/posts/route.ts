import { PostStatus, Prisma, WasteCategory } from "@prisma/client";
import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { buildWastePostSearchWhere } from "@/lib/search";
import { authenticateRequest } from "@/lib/server-auth";

const VALID_STATUSES: PostStatus[] = [
  "OPEN",
  "COLLECTOR_ASSIGNED",
  "PICKUP_IN_PROGRESS",
  "COLLECTED",
  "RECEIVED_AT_HUB",
  "COMPLETED",
  "CANCELLED",
];

const VALID_CATEGORIES: WasteCategory[] = [
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
];

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status")?.trim().toUpperCase();
    const categoryParam = searchParams.get("category")?.trim().toUpperCase();
    const visibilityParam = searchParams.get("visibility")?.trim().toUpperCase();
    const query = searchParams.get("q")?.trim() ?? "";
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? "20") || 20));

    const where: Prisma.WastePostWhereInput = {};

    if (statusParam && VALID_STATUSES.includes(statusParam as PostStatus)) {
      where.status = statusParam as PostStatus;
    }

    if (categoryParam && VALID_CATEGORIES.includes(categoryParam as WasteCategory)) {
      where.category = categoryParam as WasteCategory;
    }

    if (visibilityParam === "HIDDEN") {
      where.isHidden = true;
    } else if (visibilityParam === "VISIBLE") {
      where.isHidden = false;
    }

    if (query) {
      const searchWhere = buildWastePostSearchWhere(query, {
        includeSellerPhone: true,
      });
      if (searchWhere) {
        where.AND = [searchWhere];
      }
    }

    const [total, posts] = await Promise.all([
      prisma.wastePost.count({ where }),
      prisma.wastePost.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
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
          collectionRecord: {
            select: {
              id: true,
              actualWeightKg: true,
              hubVerifiedWeightKg: true,
              ratePerKgBdt: true,
              totalValueBdt: true,
              householdPointsAwarded: true,
              collectorPointsAwarded: true,
              otpVerifiedAt: true,
              hubVerifiedAt: true,
            },
          },
          _count: {
            select: { disputes: true, saves: true },
          },
        },
      }),
    ]);

    return successResponse({
      posts: posts.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        category: p.category,
        estimatedWeightKg: p.estimatedWeightKg,
        area: p.area,
        address: p.address,
        pickupWindow: p.pickupWindow,
        status: p.status,
        isHidden: p.isHidden,
        likeCount: p.likeCount,
        commentCount: p.commentCount,
        saveCount: p._count.saves,
        photos: p.photos,
        createdAt: p.createdAt.toISOString(),
        seller: p.seller,
        assignedCollector: p.assignedCollector,
        assignedHub: p.assignedHub,
        collectionRecord: p.collectionRecord
          ? {
              ...p.collectionRecord,
              otpVerifiedAt: p.collectionRecord.otpVerifiedAt.toISOString(),
              hubVerifiedAt:
                p.collectionRecord.hubVerifiedAt?.toISOString() ?? null,
            }
          : null,
        disputeCount: p._count.disputes,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Failed to fetch admin posts:", getErrorMessage(error));
    return errorResponse("POSTS_FETCH_FAILED", "Unable to load waste posts.", 500);
  }
}
