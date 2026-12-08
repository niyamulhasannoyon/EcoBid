import { NextRequest } from "next/server";
import {
  buildCategoryStatsFromAggregates,
  CATEGORY_ORDER,
  type CollectionCategoryAggregateInput,
} from "@/lib/admin-audit-filter";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const [
      collectors,
      rates,
      disputes,
      passwordResets,
      postCountsByStatus,
      userCountsByRole,
      collectionAggregate,
      recentCollections,
      postsByCategory,
      completedCollectionsByPost,
      openReportsCount,
      hiddenPostsCount,
      suspendedUsersCount,
      mutedUsersCount,
      totalCommentsCount,
      hiddenCommentsCount,
      totalPostLikesCount,
      totalCommentLikesCount,
      hubInventoryByCategory,
      bulkSaleAggregate,
      pointsIssuedAggregate,
      pointsRedeemedAggregate,
      pendingRedemptionsCount,
      pendingHubIntakeCount,
      collectorCountsByStatus,
      openDisputesCount,
      pendingResetsCount,
    ] = await Promise.all([
      prisma.collectorProfile.findMany({
        take: 50,
        include: {
          assignedHub: {
            select: { id: true, name: true, area: true },
          },
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
              area: true,
              ratingAvg: true,
              ratingCount: true,
              rewardPoints: true,
              createdAt: true,
            },
          },
        },
        orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
      }),
      prisma.marketRate.findMany(),
      prisma.dispute.findMany({
        take: 50,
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
      prisma.collectionRecord.aggregate({
        _count: { _all: true },
        _sum: {
          actualWeightKg: true,
          totalValueBdt: true,
        },
      }),
      prisma.collectionRecord.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          post: {
            select: {
              id: true,
              title: true,
              category: true,
              area: true,
              status: true,
              seller: { select: { id: true, fullName: true, phone: true } },
            },
          },
          collector: {
            select: {
              id: true,
              fullName: true,
              collector: { select: { businessName: true } },
            },
          },
          hub: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.wastePost.groupBy({
        by: ["category"],
        _count: { _all: true },
        _sum: { estimatedWeightKg: true },
      }),
      prisma.$queryRaw<CollectionCategoryAggregateInput[]>`
        SELECT
          p."category"::text AS "category",
          COUNT(*)::int AS "completedCount",
          COALESCE(SUM(c."actualWeightKg"), 0)::float8 AS "totalWeightKg",
          COALESCE(SUM(c."totalValueBdt"), 0)::float8 AS "totalAmountBdt"
        FROM "CollectionRecord" c
        INNER JOIN "WastePost" p ON p."id" = c."postId"
        GROUP BY p."category"
      `,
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
      prisma.hubInventory.groupBy({
        by: ["category"],
        _sum: {
          availableWeightKg: true,
          totalCollectedKg: true,
          totalSoldKg: true,
        },
      }),
      prisma.bulkSaleBatch.aggregate({
        _count: { _all: true },
        _sum: {
          weightSoldKg: true,
          totalRevenueBdt: true,
        },
      }),
      prisma.pointTransaction.aggregate({
        where: { points: { gt: 0 } },
        _sum: { points: true },
      }),
      prisma.pointTransaction.aggregate({
        where: { type: "REDEEM_BENEFIT" },
        _sum: { points: true },
      }),
      prisma.rewardRedemption.count({
        where: { status: "PENDING" },
      }),
      prisma.wastePost.count({
        where: { status: "COLLECTED" },
      }),
      prisma.collectorProfile.groupBy({
        by: ["verificationStatus"],
        _count: { _all: true },
      }),
      prisma.dispute.count({
        where: { status: "OPEN" },
      }),
      prisma.passwordResetRequest.count({
        where: { status: "PENDING" },
      }),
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

    const collectorStatusCounts = Object.fromEntries(
      collectorCountsByStatus.map((item) => [
        item.verificationStatus,
        item._count._all,
      ]),
    );

    const categoryBreakdown = buildCategoryStatsFromAggregates({
      postsByCategory,
      collectionsByCategory: completedCollectionsByPost,
      hubInventoryByCategory,
    });

    const totalHubStockKg = hubInventoryByCategory.reduce(
      (acc, inv) => acc + (inv._sum.availableWeightKg ?? 0),
      0,
    );

    const totalPointsIssued = pointsIssuedAggregate._sum.points ?? 0;
    const totalPointsRedeemed = Math.abs(pointsRedeemedAggregate._sum.points ?? 0);

    return successResponse({
      collectors: collectors.map((c) => ({
        id: c.id,
        userId: c.userId,
        businessName: c.businessName,
        nidNumber: c.nidNumber,
        nidPhotoUrl: c.nidPhotoUrl,
        serviceRadiusKm: c.serviceRadiusKm,
        assignedHubId: c.assignedHubId,
        assignedHub: c.assignedHub,
        vehicleType: c.vehicleType,
        isAvailable: c.isAvailable,
        verificationStatus: c.verificationStatus,
        verifiedAt: c.verifiedAt?.toISOString() ?? null,
        createdAt: c.createdAt.toISOString(),
        user: {
          ...c.user,
          createdAt: c.user.createdAt.toISOString(),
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
          (statusCounts.COLLECTOR_ASSIGNED ?? 0) +
          (statusCounts.PICKUP_IN_PROGRESS ?? 0),
        pendingHubIntake: pendingHubIntakeCount,
        cancelledPosts: statusCounts.CANCELLED ?? 0,
        completedPickups: statusCounts.COMPLETED ?? 0,
        totalCollections: collectionAggregate._count._all,
        hiddenPosts: hiddenPostsCount,
        totalVolumeKg:
          Math.round((collectionAggregate._sum.actualWeightKg ?? 0) * 10) / 10,
        totalValueBdt: Math.round(collectionAggregate._sum.totalValueBdt ?? 0),
        totalHubStockKg: Math.round(totalHubStockKg * 10) / 10,
        totalBulkSalesCount: bulkSaleAggregate._count._all,
        totalBulkSalesKg:
          Math.round((bulkSaleAggregate._sum.weightSoldKg ?? 0) * 10) / 10,
        totalBulkRevenueBdt: Math.round(
          bulkSaleAggregate._sum.totalRevenueBdt ?? 0,
        ),
        totalPointsIssued,
        totalPointsRedeemed,
        pendingRedemptions: pendingRedemptionsCount,
        totalUsers,
        householdCount: roleCounts.HOUSEHOLD ?? 0,
        collectorCount: roleCounts.COLLECTOR ?? 0,
        verifiedCollectors: collectorStatusCounts.VERIFIED ?? 0,
        pendingCollectors: collectorStatusCounts.PENDING ?? 0,
        suspendedUsers: suspendedUsersCount,
        mutedUsers: mutedUsersCount,
        openDisputes: openDisputesCount,
        pendingResets: pendingResetsCount,
        openReports: openReportsCount,
        totalComments: totalCommentsCount,
        hiddenComments: hiddenCommentsCount,
        totalPostLikes: totalPostLikesCount,
        totalCommentLikes: totalCommentLikesCount,
      },
      categoryBreakdown,
      recentCollections: recentCollections.map((col) => ({
        id: col.id,
        postId: col.postId,
        postTitle: col.post.title,
        postStatus: col.post.status,
        category: col.post.category,
        area: col.post.area,
        sellerName: col.post.seller.fullName,
        collectorName:
          col.collector.collector?.businessName ?? col.collector.fullName,
        hubName: col.hub?.name ?? null,
        actualWeightKg: col.actualWeightKg,
        hubVerifiedWeightKg: col.hubVerifiedWeightKg,
        ratePerKgBdt: col.ratePerKgBdt,
        totalValueBdt: col.totalValueBdt,
        householdPointsAwarded: col.householdPointsAwarded,
        collectorPointsAwarded: col.collectorPointsAwarded,
        createdAt: col.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch admin overview:", getErrorMessage(error));
    return errorResponse("ADMIN_FETCH_FAILED", "Unable to load admin data.", 500);
  }
}
