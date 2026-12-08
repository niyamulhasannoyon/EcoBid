import type {
  PointTransactionType,
  Prisma,
  RedemptionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { sendPushToUser } from "@/lib/push-notifications";
import { publishRealtimeEvent } from "@/lib/realtime-bus";

export const POINTS_PER_REWARD_BDT = 100; // 1,000 points = ৳10 reward
export const MIN_TOPUP_BDT = 100; // Minimum mobile top-up is ৳100
export const MIN_TOPUP_POINTS = MIN_TOPUP_BDT * POINTS_PER_REWARD_BDT; // 10,000 points

export async function getOrCreateRewardConfig() {
  return prisma.rewardConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      householdPointsPerBdt: 1,
      collectorPointsPerBdt: 0.5,
      collectorPointsPerKg: 5,
      collectorBasePickupPoints: 0,
    },
  });
}

export function computeFixedRateBdt(rate: {
  minPriceBdt: number;
  maxPriceBdt: number;
  fixedRateBdt?: number | null;
}): number {
  if (typeof rate.fixedRateBdt === "number" && rate.fixedRateBdt > 0) {
    return rate.fixedRateBdt;
  }
  return Math.round((rate.minPriceBdt + rate.maxPriceBdt) / 2);
}

export function estimateHouseholdPoints(
  weightKg: number,
  ratePerKgBdt: number,
  householdPointsPerBdt: number,
): number {
  return Math.max(
    1,
    Math.round(weightKg * ratePerKgBdt * householdPointsPerBdt),
  );
}

export function estimateCollectorPoints(
  totalValueBdt: number,
  collectorPointsPerBdt: number,
  collectorBasePickupPoints = 0,
): number {
  return Math.max(
    1,
    Math.round(totalValueBdt * collectorPointsPerBdt + collectorBasePickupPoints),
  );
}

export async function awardPointsTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    type: PointTransactionType;
    points: number;
    postId?: string | null;
    redemptionId?: string | null;
    description: string;
  },
) {
  const user = await tx.user.update({
    where: { id: params.userId },
    data: {
      rewardPoints: { increment: params.points },
      ...(params.points > 0
        ? { lifetimePointsEarned: { increment: params.points } }
        : {}),
    },
    select: { rewardPoints: true },
  });

  const ledger = await tx.pointTransaction.create({
    data: {
      userId: params.userId,
      type: params.type,
      points: params.points,
      balanceAfter: user.rewardPoints,
      postId: params.postId ?? null,
      redemptionId: params.redemptionId ?? null,
      description: params.description,
    },
  });

  return { balanceAfter: user.rewardPoints, ledger };
}

export class RewardsServiceError extends Error {
  status: number;
  code: string;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function redeemRewardBenefit(params: {
  userId: string;
  benefitId: string;
  payoutAccount?: string | null;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: params.userId },
      select: { id: true, role: true, rewardPoints: true, fullName: true },
    });
    if (!user) {
      throw new RewardsServiceError("USER_NOT_FOUND", "User not found", 404);
    }

    const benefit = await tx.rewardBenefit.findUnique({
      where: { id: params.benefitId },
    });
    if (!benefit || !benefit.isActive) {
      throw new RewardsServiceError(
        "BENEFIT_UNAVAILABLE",
        "This reward benefit is no longer available",
        404,
      );
    }

    if (
      benefit.targetRole !== "ALL" &&
      benefit.targetRole !== user.role
    ) {
      throw new RewardsServiceError(
        "ROLE_NOT_ELIGIBLE",
        "This benefit is not available for your account role",
        403,
      );
    }

    if (benefit.stock !== null && benefit.stock <= 0) {
      throw new RewardsServiceError(
        "OUT_OF_STOCK",
        "This benefit is currently out of stock",
        409,
      );
    }

    if (
      benefit.benefitType === "MOBILE_RECHARGE" &&
      ((benefit.monetaryValueBdt !== null &&
        benefit.monetaryValueBdt < MIN_TOPUP_BDT) ||
        benefit.pointsRequired < MIN_TOPUP_POINTS)
    ) {
      throw new RewardsServiceError(
        "MIN_TOPUP_NOT_MET",
        `Minimum mobile top-up is ৳${MIN_TOPUP_BDT} (${MIN_TOPUP_POINTS.toLocaleString()} points).`,
        400,
      );
    }

    if (user.rewardPoints < benefit.pointsRequired) {
      throw new RewardsServiceError(
        "INSUFFICIENT_POINTS",
        `You need ${benefit.pointsRequired} points to redeem this benefit`,
        400,
      );
    }

    if (
      (benefit.benefitType === "CASH_BKASH" ||
        benefit.benefitType === "CASH_NAGAD" ||
        benefit.benefitType === "MOBILE_RECHARGE") &&
      (!params.payoutAccount || params.payoutAccount.trim().length < 6)
    ) {
      throw new RewardsServiceError(
        "PAYOUT_ACCOUNT_REQUIRED",
        "Enter your bKash, Nagad, or mobile number for payout",
        400,
      );
    }

    if (benefit.stock !== null) {
      const stockUpdate = await tx.rewardBenefit.updateMany({
        where: { id: benefit.id, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } },
      });
      if (stockUpdate.count === 0) {
        throw new RewardsServiceError(
          "OUT_OF_STOCK",
          "This benefit is currently out of stock",
          409,
        );
      }
    }

    const redemption = await tx.rewardRedemption.create({
      data: {
        userId: user.id,
        benefitId: benefit.id,
        pointsSpent: benefit.pointsRequired,
        status: "PENDING",
        payoutAccount: params.payoutAccount?.trim() || null,
      },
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
    });

    const { balanceAfter } = await awardPointsTx(tx, {
      userId: user.id,
      type: "REDEEM_BENEFIT",
      points: -benefit.pointsRequired,
      redemptionId: redemption.id,
      description: `Redeemed ${benefit.titleEn}`,
    });

    return { redemption, balanceAfter };
  });

  publishRealtimeEvent({
    type: "rewards:updated",
    payload: {
      userId: params.userId,
      rewardPoints: result.balanceAfter,
    },
  });
  publishRealtimeEvent({
    type: "admin:updated",
    payload: { scope: "redemptions" },
  });

  return result;
}

export async function processRewardRedemption(params: {
  redemptionId: string;
  adminId: string;
  status: Exclude<RedemptionStatus, "PENDING">;
  adminNote?: string | null;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.rewardRedemption.findUnique({
      where: { id: params.redemptionId },
      include: {
        benefit: true,
        user: { select: { id: true, rewardPoints: true } },
      },
    });

    if (!existing) {
      throw new RewardsServiceError(
        "REDEMPTION_NOT_FOUND",
        "Redemption request not found",
        404,
      );
    }

    if (existing.status === "FULFILLED" || existing.status === "REJECTED") {
      throw new RewardsServiceError(
        "ALREADY_PROCESSED",
        `Redemption is already ${existing.status.toLowerCase()}`,
        409,
      );
    }

    const updated = await tx.rewardRedemption.update({
      where: { id: existing.id },
      data: {
        status: params.status,
        adminNote: params.adminNote?.trim() || null,
        processedByAdminId: params.adminId,
        processedAt: new Date(),
      },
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
        user: {
          select: { id: true, fullName: true, phone: true, role: true },
        },
      },
    });

    let newBalance = existing.user.rewardPoints;

    if (params.status === "REJECTED") {
      const refund = await awardPointsTx(tx, {
        userId: existing.userId,
        type: "REDEEM_REFUND",
        points: existing.pointsSpent,
        redemptionId: existing.id,
        description: `Refund for rejected redemption: ${existing.benefit.titleEn}`,
      });
      newBalance = refund.balanceAfter;

      if (existing.benefit.stock !== null) {
        await tx.rewardBenefit.update({
          where: { id: existing.benefitId },
          data: { stock: { increment: 1 } },
        });
      }
    }

    await tx.notification.create({
      data: {
        userId: existing.userId,
        type: "REDEMPTION_UPDATED",
        actorId: params.adminId,
      },
    });

    await tx.adminAuditLog.create({
      data: {
        adminId: params.adminId,
        action: `REDEMPTION_${params.status}`,
        targetType: "REWARD_REDEMPTION",
        targetId: existing.id,
        meta: {
          benefitTitle: existing.benefit.titleEn,
          pointsSpent: existing.pointsSpent,
          adminNote: params.adminNote ?? null,
        },
      },
    });

    return { updated, newBalance };
  });

  publishRealtimeEvent({
    type: "rewards:updated",
    payload: {
      userId: result.updated.userId,
      rewardPoints: result.newBalance,
    },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: result.updated.userId },
  });
  publishRealtimeEvent({
    type: "admin:updated",
    payload: { scope: "redemptions" },
  });

  void sendPushToUser({
    userId: result.updated.userId,
    title:
      params.status === "FULFILLED"
        ? "Reward Fulfilled!"
        : params.status === "APPROVED"
          ? "Reward Approved"
          : "Redemption Rejected & Refunded",
    body:
      params.status === "REJECTED"
        ? `${result.updated.pointsSpent} points refunded for ${result.updated.benefit.titleEn}.`
        : `Your ${result.updated.benefit.titleEn} request is now ${params.status.toLowerCase()}.`,
    url: "/dashboard",
  });

  return result.updated;
}
