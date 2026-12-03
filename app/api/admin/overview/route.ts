import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

const CATEGORY_ORDER = [
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
] as const;

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const [
      recyclers,
      rates,
      disputes,
      passwordResets,
      postCountsByStatus,
      userCountsByRole,
      transactionAggregate,
      recentTransactions,
      postsByCategory,
      completedTransactionsByPost,
      openReportsCount,
      hiddenPostsCount,
      suspendedUsersCount,
      mutedUsersCount,
      totalCommentsCount,
      hiddenCommentsCount,
      totalPostLikesCount,
      totalCommentLikesCount,
      totalBidsCount,
    ] = await Promise.all([
      prisma.recyclerProfile.findMany({
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
              area: true,
              ratingAvg: true,
              ratingCount: true,
              createdAt: true,
            },
          },
        },
        orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
      }),
      prisma.marketRate.findMany(),
      prisma.dispute.findMany({
        include: {
          reporter: {
            select: { id: true, fullName: true, phone: true, role: true },
          },
          post: {
            select: {
              id: true,
              title: true,
              category: true,
              area: true,
              status: true,
            },
          },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      }),
      prisma.passwordResetRequest.findMany({
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 50,
      }),
      prisma.wastePost.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.user.groupBy({
        by: ["role"],
        _count: { _all: true },
      }),
      prisma.pickupTransaction.aggregate({
        _count: { _all: true },
        _sum: {
          actualWeightKg: true,
          totalAmountBdt: true,
        },
      }),
      prisma.pickupTransaction.findMany({
        take: 8,
        orderBy: { completedAt: "desc" },
        include: {
          post: {
            select: {
              id: true,
              title: true,
              category: true,
              area: true,
              seller: { select: { id: true, fullName: true, phone: true } },
            },
          },
          bid: {
            select: {
              recycler: {
                select: {
                  id: true,
                  fullName: true,
                  recycler: { select: { businessName: true } },
                },
              },
            },
          },
        },
      }),
      prisma.wastePost.groupBy({
        by: ["category"],
        _count: { _all: true },
        _sum: { estimatedWeightKg: true },
      }),
      prisma.pickupTransaction.findMany({
        select: {
          actualWeightKg: true,
          totalAmountBdt: true,
          post: { select: { category: true } },
        },
      }),
      prisma.contentReport.count({
        where: { status: "OPEN" },
      }),
      prisma.wastePost.count({
        where: { isHidden: true },
      }),
      prisma.user.count({
        where: { isSuspended: true },
      }),
      prisma.user.count({
        where: { commentBannedUntil: { gt: new Date() } },
      }),
      prisma.postComment.count(),
      prisma.postComment.count({
        where: { status: { not: "VISIBLE" } },
      }),
      prisma.postLike.count(),
      prisma.commentLike.count(),
      prisma.bid.count(),
    ]);

    rates.sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
    );

    const statusCounts = Object.fromEntries(
      postCountsByStatus.map((item) => [item.status, item._count._all]),
    );
    const roleCounts = Object.fromEntries(
      userCountsByRole.map((item) => [item.role, item._count._all]),
    );

    const totalPosts = postCountsByStatus.reduce(
      (acc, item) => acc + item._count._all,
      0,
    );
    const totalUsers = userCountsByRole.reduce(
      (acc, item) => acc + item._count._all,
      0,
    );

    const categoryStatsMap = new Map<
      string,
      {
        category: string;
        postCount: number;
        completedCount: number;
        totalWeightKg: number;
        totalAmountBdt: number;
      }
    >();

    for (const cat of CATEGORY_ORDER) {
      categoryStatsMap.set(cat, {
        category: cat,
        postCount: 0,
        completedCount: 0,
        totalWeightKg: 0,
        totalAmountBdt: 0,
      });
    }

    for (const row of postsByCategory) {
      const entry = categoryStatsMap.get(row.category);
      if (entry) {
        entry.postCount = row._count._all;
      }
    }

    for (const tx of completedTransactionsByPost) {
      const entry = categoryStatsMap.get(tx.post.category);
      if (entry) {
        entry.completedCount += 1;
        entry.totalWeightKg += tx.actualWeightKg;
        entry.totalAmountBdt += tx.totalAmountBdt;
      }
    }

    return successResponse({
      recyclers: recyclers.map((r) => ({
        id: r.id,
        userId: r.userId,
        businessName: r.businessName,
        nidNumber: r.nidNumber,
        nidPhotoUrl: r.nidPhotoUrl,
        serviceRadiusKm: r.serviceRadiusKm,
        verificationStatus: r.verificationStatus,
        verifiedAt: r.verifiedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        user: {
          ...r.user,
          createdAt: r.user.createdAt.toISOString(),
        },
      })),
      rates,
      disputes: disputes.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
      passwordResets: passwordResets.map((req) => ({
        id: req.id,
        identifier: req.identifier,
        status: req.status,
        createdAt: req.createdAt.toISOString(),
      })),
      stats: {
        totalPosts,
        openPosts: statusCounts.OPEN ?? 0,
        activePickups:
          (statusCounts.BID_ACCEPTED ?? 0) +
          (statusCounts.PICKUP_IN_PROGRESS ?? 0),
        cancelledPosts: statusCounts.CANCELLED ?? 0,
        completedPickups: transactionAggregate._count._all,
        hiddenPosts: hiddenPostsCount,
        totalVolumeKg: Math.round((transactionAggregate._sum.actualWeightKg ?? 0) * 10) / 10,
        totalGmvBdt: Math.round(transactionAggregate._sum.totalAmountBdt ?? 0),
        totalUsers,
        householdCount: roleCounts.HOUSEHOLD ?? 0,
        recyclerCount: roleCounts.RECYCLER ?? 0,
        verifiedRecyclers: recyclers.filter(
          (r) => r.verificationStatus === "VERIFIED",
        ).length,
        pendingRecyclers: recyclers.filter(
          (r) => r.verificationStatus === "PENDING",
        ).length,
        suspendedUsers: suspendedUsersCount,
        mutedUsers: mutedUsersCount,
        openDisputes: disputes.filter((d) => d.status === "OPEN").length,
        pendingResets: passwordResets.filter((r) => r.status === "PENDING")
          .length,
        openReports: openReportsCount,
        totalComments: totalCommentsCount,
        hiddenComments: hiddenCommentsCount,
        totalPostLikes: totalPostLikesCount,
        totalCommentLikes: totalCommentLikesCount,
        totalBids: totalBidsCount,
      },
      categoryBreakdown: Array.from(categoryStatsMap.values()),
      recentTransactions: recentTransactions.map((tx) => ({
        id: tx.id,
        postId: tx.postId,
        postTitle: tx.post.title,
        category: tx.post.category,
        area: tx.post.area,
        sellerName: tx.post.seller.fullName,
        recyclerName:
          tx.bid.recycler.recycler?.businessName ?? tx.bid.recycler.fullName,
        actualWeightKg: tx.actualWeightKg,
        pricePerKg: tx.pricePerKg,
        totalAmountBdt: tx.totalAmountBdt,
        paymentMethod: tx.paymentMethod,
        completedAt: tx.completedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch admin overview:", getErrorMessage(error));
    return errorResponse("ADMIN_FETCH_FAILED", "Unable to load admin data.", 500);
  }
}
