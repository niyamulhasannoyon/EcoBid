import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { getOrCreateRewardConfig } from "@/lib/rewards-service";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD", "COLLECTOR"]);
  if (auth.error) return auth.error;

  try {
    const roleFilter =
      auth.user.role === "COLLECTOR"
        ? (["ALL", "COLLECTOR"] as const)
        : (["ALL", "HOUSEHOLD"] as const);

    const [config, benefits, redemptions, transactions] = await Promise.all([
      getOrCreateRewardConfig(),
      prisma.rewardBenefit.findMany({
        where: {
          isActive: true,
          targetRole: { in: [...roleFilter] },
        },
        orderBy: [{ pointsRequired: "asc" }, { createdAt: "desc" }],
      }),
      prisma.rewardRedemption.findMany({
        where: { userId: auth.user.id },
        include: {
          benefit: {
            select: {
              id: true,
              titleEn: true,
              titleBn: true,
              benefitType: true,
              monetaryValueBdt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.pointTransaction.findMany({
        where: { userId: auth.user.id },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
    ]);

    return successResponse({
      rewardPoints: auth.user.rewardPoints,
      lifetimePointsEarned: auth.user.lifetimePointsEarned,
      config: {
        ...config,
        updatedAt: config.updatedAt.toISOString(),
      },
      benefits: benefits.map((b) => ({
        ...b,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
      })),
      redemptions: redemptions.map((r) => ({
        ...r,
        processedAt: r.processedAt ? r.processedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      transactions: transactions.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch rewards summary:", getErrorMessage(error));
    return errorResponse(
      "REWARDS_FETCH_FAILED",
      "Unable to load reward points and benefits.",
      500,
    );
  }
}
