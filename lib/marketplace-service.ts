import { randomInt } from "node:crypto";
import type { WasteCategory } from "@prisma/client";
import { errorResponse } from "@/lib/api-response";
import { recordPickupSystemEvent } from "@/lib/chat-service";
import { createNotificationRecord } from "@/lib/community-service";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { prisma } from "@/lib/db";
import {
  fullPostInclude,
  type RateAndRewardLookup,
  serializeWastePost,
} from "@/lib/post-serializer";
import { sendPushToUser } from "@/lib/push-notifications";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import {
  awardPointsTx,
  computeFixedRateBdt,
  estimateCollectorPoints,
  estimateHouseholdPoints,
  getOrCreateRewardConfig,
} from "@/lib/rewards-service";
import type { WastePostItem } from "@/types/marketplace";

class MarketplaceServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function toMarketplaceErrorResponse(error: unknown) {
  if (error instanceof MarketplaceServiceError) {
    return errorResponse(
      error.code,
      error.message,
      error.status,
      error.fieldErrors,
    );
  }
  return null;
}

export async function getRateAndRewardLookup(): Promise<RateAndRewardLookup> {
  const [rates, config] = await Promise.all([
    prisma.marketRate.findMany(),
    getOrCreateRewardConfig(),
  ]);

  const rateByCategory = new Map<WasteCategory, number>();
  for (const rate of rates) {
    rateByCategory.set(rate.category, computeFixedRateBdt(rate));
  }

  return {
    rateByCategory,
    householdPointsPerBdt: config.householdPointsPerBdt,
    collectorPointsPerBdt: config.collectorPointsPerBdt,
    collectorPointsPerKg: config.collectorPointsPerKg,
    collectorBasePickupPoints: config.collectorBasePickupPoints,
  };
}

export async function claimPickupForPost(params: {
  postId: string;
  collectorId: string;
  viewerLat?: number | null;
  viewerLng?: number | null;
}): Promise<{ post: WastePostItem }> {
  const { postId, collectorId, viewerLat, viewerLng } = params;
  const pickupOtp = String(randomInt(1000, 10000));

  const updatedPost = await prisma.$transaction(async (tx) => {
    const collectorUser = await tx.user.findUnique({
      where: { id: collectorId },
      include: { collector: true },
    });

    if (
      !collectorUser ||
      collectorUser.role !== "COLLECTOR" ||
      collectorUser.collector?.verificationStatus !== "VERIFIED"
    ) {
      throw new MarketplaceServiceError(
        "FORBIDDEN",
        "Only verified collectors can claim pickups.",
        403,
      );
    }

    if (collectorUser.isSuspended) {
      throw new MarketplaceServiceError(
        "ACCOUNT_SUSPENDED",
        "Your account is currently suspended.",
        403,
      );
    }

    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      select: { id: true, sellerId: true, status: true, isHidden: true },
    });

    if (!post || post.isHidden) {
      throw new MarketplaceServiceError("NOT_FOUND", "Listing not found.", 404);
    }

    if (post.sellerId === collectorId) {
      throw new MarketplaceServiceError(
        "FORBIDDEN",
        "You cannot claim your own listing.",
        403,
      );
    }

    let assignedHubId = collectorUser.collector.assignedHubId ?? null;
    if (!assignedHubId) {
      const fallbackHub = await tx.hub.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      assignedHubId = fallbackHub?.id ?? null;
    }

    const claimed = await tx.wastePost.updateMany({
      where: { id: postId, status: "OPEN", isHidden: false },
      data: {
        status: "COLLECTOR_ASSIGNED",
        assignedCollectorId: collectorId,
        assignedHubId,
        pickupOtp,
        otpFailedAttempts: 0,
        otpLockedUntil: null,
        claimedAt: new Date(),
      },
    });

    if (claimed.count !== 1) {
      throw new MarketplaceServiceError(
        "ALREADY_CLAIMED",
        "This pickup was already claimed by another collector.",
        409,
      );
    }

    await recordPickupSystemEvent(tx, {
      postId,
      senderId: collectorId,
      body: "Collector assigned · 4-digit pickup OTP ready",
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "PICKUP_CLAIMED",
      postId,
      actorId: collectorId,
    });

    return tx.wastePost.findUniqueOrThrow({
      where: { id: postId },
      include: fullPostInclude,
    });
  });

  const lookup = await getRateAndRewardLookup();

  publishRealtimeEvent({
    type: "marketplace:pickup_claimed",
    payload: {
      postId,
      householdId: updatedPost.sellerId,
      collectorId,
    },
  });
  publishRealtimeEvent({
    type: "community:post_updated",
    payload: { postId, status: updatedPost.status },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: updatedPost.sellerId },
  });

  void sendPushToUser({
    userId: updatedPost.sellerId,
    title: "Collector Assigned!",
    body: `${updatedPost.assignedCollector?.fullName ?? "A verified collector"} claimed "${updatedPost.title}".`,
    url: `/dashboard/household?post=${encodeURIComponent(postId)}`,
    data: {
      type: "PICKUP_CLAIMED",
      postId,
    },
  });

  return {
    post: serializeWastePost(updatedPost, {
      userId: collectorId,
      role: "COLLECTOR",
      lat: viewerLat,
      lng: viewerLng,
      lookup,
    }),
  };
}

export async function startPickupForPost(params: {
  postId: string;
  collectorId: string;
  viewerLat?: number | null;
  viewerLng?: number | null;
}): Promise<{ post: WastePostItem }> {
  const { postId, collectorId, viewerLat, viewerLng } = params;

  const updatedPost = await prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      select: {
        id: true,
        sellerId: true,
        assignedCollectorId: true,
        status: true,
        title: true,
      },
    });

    if (!post) {
      throw new MarketplaceServiceError("NOT_FOUND", "Listing not found.", 404);
    }

    if (post.assignedCollectorId !== collectorId) {
      throw new MarketplaceServiceError(
        "FORBIDDEN",
        "Only the assigned collector can start this pickup.",
        403,
      );
    }

    if (post.status !== "COLLECTOR_ASSIGNED") {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "Pickup can only be started when collector is assigned.",
        409,
      );
    }

    await tx.wastePost.update({
      where: { id: postId },
      data: {
        status: "PICKUP_IN_PROGRESS",
        pickupStartedAt: new Date(),
      },
    });

    await recordPickupSystemEvent(tx, {
      postId,
      senderId: collectorId,
      body: "Collector is on the way to your pickup address",
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "PICKUP_STARTED",
      postId,
      actorId: collectorId,
    });

    return tx.wastePost.findUniqueOrThrow({
      where: { id: postId },
      include: fullPostInclude,
    });
  });

  const lookup = await getRateAndRewardLookup();

  publishRealtimeEvent({
    type: "marketplace:pickup_updated",
    payload: { postId, status: "PICKUP_IN_PROGRESS" },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: updatedPost.sellerId },
  });

  void sendPushToUser({
    userId: updatedPost.sellerId,
    title: "Collector on the Way",
    body: `Your collector is heading to pick up "${updatedPost.title}".`,
    url: `/dashboard/household?post=${encodeURIComponent(postId)}`,
    data: {
      type: "PICKUP_STARTED",
      postId,
    },
  });

  return {
    post: serializeWastePost(updatedPost, {
      userId: collectorId,
      role: "COLLECTOR",
      lat: viewerLat,
      lng: viewerLng,
      lookup,
    }),
  };
}

export async function completeDoorstepCollection(params: {
  postId: string;
  collectorId: string;
  actualWeightKg: number;
  pickupOtp: string;
  viewerLat?: number | null;
  viewerLng?: number | null;
}): Promise<{
  post: WastePostItem;
  householdPointsAwarded: number;
  totalValueBdt: number;
}> {
  const { postId, collectorId, actualWeightKg, pickupOtp, viewerLat, viewerLng } =
    params;

  const post = await prisma.wastePost.findUnique({
    where: { id: postId },
    select: {
      id: true,
      sellerId: true,
      assignedCollectorId: true,
      assignedHubId: true,
      category: true,
      title: true,
      status: true,
      pickupOtp: true,
      otpFailedAttempts: true,
      otpLockedUntil: true,
    },
  });

  if (!post) {
    throw new MarketplaceServiceError("NOT_FOUND", "Listing not found.", 404);
  }

  if (post.assignedCollectorId !== collectorId) {
    throw new MarketplaceServiceError(
      "FORBIDDEN",
      "Only the assigned collector can complete doorstep handover.",
      403,
    );
  }

  if (
    post.status !== "COLLECTOR_ASSIGNED" &&
    post.status !== "PICKUP_IN_PROGRESS"
  ) {
    throw new MarketplaceServiceError(
      "INVALID_STATUS",
      "This pickup is not awaiting doorstep collection.",
      409,
    );
  }

  if (post.otpLockedUntil && post.otpLockedUntil.getTime() > Date.now()) {
    throw new MarketplaceServiceError(
      "OTP_LOCKED",
      "Too many wrong OTP attempts. Wait 15 minutes before trying again.",
      429,
    );
  }

  if (!post.pickupOtp || post.pickupOtp !== pickupOtp) {
    const nextAttempts = post.otpFailedAttempts + 1;
    const lockedUntil =
      nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

    await prisma.wastePost.update({
      where: { id: postId },
      data: {
        otpFailedAttempts: nextAttempts,
        otpLockedUntil: lockedUntil,
      },
    });

    throw new MarketplaceServiceError(
      "INVALID_OTP",
      lockedUntil
        ? "Incorrect OTP. Too many failed attempts — locked for 15 minutes."
        : `Incorrect 4-digit pickup OTP (${5 - nextAttempts} attempts left).`,
      400,
      { pickupOtp: ["Incorrect 4-digit pickup OTP"] },
    );
  }

  const [marketRate, rewardConfig] = await Promise.all([
    prisma.marketRate.findUnique({ where: { category: post.category } }),
    getOrCreateRewardConfig(),
  ]);

  const ratePerKgBdt = marketRate
    ? computeFixedRateBdt(marketRate)
    : WASTE_CATEGORY_META[post.category].defaultFixed;
  const totalValueBdt = Math.round(actualWeightKg * ratePerKgBdt * 100) / 100;
  const householdPointsAwarded = estimateHouseholdPoints(
    actualWeightKg,
    ratePerKgBdt,
    rewardConfig.householdPointsPerBdt,
  );

  const result = await prisma.$transaction(async (tx) => {
    const transitioned = await tx.wastePost.updateMany({
      where: {
        id: postId,
        assignedCollectorId: collectorId,
        status: { in: ["COLLECTOR_ASSIGNED", "PICKUP_IN_PROGRESS"] },
      },
      data: {
        status: "COLLECTED",
        collectedAt: new Date(),
        otpFailedAttempts: 0,
        otpLockedUntil: null,
      },
    });

    if (transitioned.count !== 1) {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "Pickup was already completed or modified.",
        409,
      );
    }

    await tx.collectionRecord.create({
      data: {
        postId,
        collectorId,
        hubId: post.assignedHubId,
        actualWeightKg,
        ratePerKgBdt,
        totalValueBdt,
        householdPointsAwarded,
        otpVerifiedAt: new Date(),
      },
    });

    const { balanceAfter } = await awardPointsTx(tx, {
      userId: post.sellerId,
      type: "EARN_HOUSEHOLD_SALE",
      points: householdPointsAwarded,
      postId,
      description: `Sold ${actualWeightKg} kg (${post.category}) — ৳${totalValueBdt} hand cash`,
    });

    await recordPickupSystemEvent(tx, {
      postId,
      senderId: collectorId,
      body: `Handover verified · ${actualWeightKg} kg · ৳${totalValueBdt} hand cash · +${householdPointsAwarded} pts credited`,
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "PICKUP_COLLECTED",
      postId,
      actorId: collectorId,
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "POINTS_EARNED",
      postId,
      actorId: collectorId,
    });

    const fullPost = await tx.wastePost.findUniqueOrThrow({
      where: { id: postId },
      include: fullPostInclude,
    });

    return { fullPost, balanceAfter };
  });

  const lookup = await getRateAndRewardLookup();

  publishRealtimeEvent({
    type: "marketplace:pickup_updated",
    payload: { postId, status: "COLLECTED" },
  });
  publishRealtimeEvent({
    type: "community:post_updated",
    payload: { postId, status: "COLLECTED" },
  });
  publishRealtimeEvent({
    type: "rewards:updated",
    payload: { userId: post.sellerId, rewardPoints: result.balanceAfter },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: post.sellerId },
  });
  publishRealtimeEvent({
    type: "admin:updated",
    payload: { scope: "hubs" },
  });

  void sendPushToUser({
    userId: post.sellerId,
    title: `+${householdPointsAwarded} Reward Points Earned!`,
    body: `Handover verified for "${post.title}" (${actualWeightKg} kg).`,
    url: `/dashboard/household?post=${encodeURIComponent(postId)}`,
    data: {
      type: "PICKUP_COLLECTED",
      postId,
    },
  });

  return {
    post: serializeWastePost(result.fullPost, {
      userId: collectorId,
      role: "COLLECTOR",
      lat: viewerLat,
      lng: viewerLng,
      lookup,
    }),
    householdPointsAwarded,
    totalValueBdt,
  };
}

export async function verifyHubIntakeForPost(params: {
  postId: string;
  adminId: string;
  hubVerifiedWeightKg: number;
  hubId?: string;
}): Promise<{
  post: WastePostItem;
  collectorPointsAwarded: number;
}> {
  const { postId, adminId, hubVerifiedWeightKg, hubId: overrideHubId } = params;

  const rewardConfig = await getOrCreateRewardConfig();

  const result = await prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      include: { collectionRecord: true },
    });

    if (!post) {
      throw new MarketplaceServiceError("NOT_FOUND", "Listing not found.", 404);
    }

    if (post.status !== "COLLECTED" || !post.collectionRecord) {
      throw new MarketplaceServiceError(
        "INVALID_STATUS",
        "Only collected pickups awaiting hub verification can be verified.",
        409,
      );
    }

    const verifiedValueBdt =
      Math.round(
        hubVerifiedWeightKg * post.collectionRecord.ratePerKgBdt * 100,
      ) / 100;
    const collectorPointsAwarded = estimateCollectorPoints(
      verifiedValueBdt,
      rewardConfig.collectorPointsPerBdt,
      rewardConfig.collectorBasePickupPoints,
    );

    let resolvedHubId =
      overrideHubId ?? post.collectionRecord.hubId ?? post.assignedHubId ?? null;
    if (!resolvedHubId) {
      const defaultHub = await tx.hub.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (!defaultHub) {
        throw new MarketplaceServiceError(
          "HUB_NOT_FOUND",
          "No active Hub found to receive inventory.",
          400,
        );
      }
      resolvedHubId = defaultHub.id;
    }

    const now = new Date();

    await tx.wastePost.update({
      where: { id: postId },
      data: {
        status: "COMPLETED",
        assignedHubId: resolvedHubId,
        hubVerifiedAt: now,
      },
    });

    await tx.collectionRecord.update({
      where: { id: post.collectionRecord.id },
      data: {
        hubId: resolvedHubId,
        hubVerifiedWeightKg,
        collectorPointsAwarded: result.collectorPointsAwarded,
        hubVerifiedAt: now,
        verifiedByAdminId: adminId,
      },
    });

    await tx.hubInventory.upsert({
      where: {
        hubId_category: {
          hubId: resolvedHubId,
          category: post.category,
        },
      },
      update: {
        availableWeightKg: { increment: hubVerifiedWeightKg },
        totalCollectedKg: { increment: hubVerifiedWeightKg },
      },
      create: {
        hubId: resolvedHubId,
        category: post.category,
        availableWeightKg: hubVerifiedWeightKg,
        totalCollectedKg: hubVerifiedWeightKg,
        totalSoldKg: 0,
      },
    });

    const { balanceAfter } = await awardPointsTx(tx, {
      userId: post.collectionRecord.collectorId,
      type: "EARN_COLLECTOR_DROPOFF",
      points: collectorPointsAwarded,
      postId,
      description: `Hub drop-off verified: ${hubVerifiedWeightKg} kg (${post.category}) — ৳${verifiedValueBdt}`,
    });

    await tx.adminAuditLog.create({
      data: {
        adminId,
        action: "HUB_INTAKE_VERIFIED",
        targetType: "WastePost",
        targetId: postId,
        meta: {
          hubId: resolvedHubId,
          hubVerifiedWeightKg,
          collectorId: post.collectionRecord.collectorId,
          collectorPointsAwarded: result.collectorPointsAwarded,
        },
      },
    });

    await createNotificationRecord(tx, {
      userId: post.collectionRecord.collectorId,
      type: "HUB_VERIFIED",
      postId,
      actorId: adminId,
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "HUB_VERIFIED",
      postId,
      actorId: adminId,
    });

    const fullPost = await tx.wastePost.findUniqueOrThrow({
      where: { id: postId },
      include: fullPostInclude,
    });

    return {
      fullPost,
      resolvedHubId,
      collectorId: post.collectionRecord.collectorId,
      collectorBalance: balanceAfter,
      collectorPointsAwarded,
    };
  });

  const lookup = await getRateAndRewardLookup();

  publishRealtimeEvent({
    type: "marketplace:hub_verified",
    payload: {
      postId,
      hubId: result.resolvedHubId,
      collectorId: result.collectorId,
    },
  });
  publishRealtimeEvent({
    type: "marketplace:pickup_updated",
    payload: { postId, status: "COMPLETED" },
  });
  publishRealtimeEvent({
    type: "rewards:updated",
    payload: {
      userId: result.collectorId,
      rewardPoints: result.collectorBalance,
    },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: result.collectorId },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: result.fullPost.sellerId },
  });
  publishRealtimeEvent({
    type: "admin:updated",
    payload: { scope: "hubs" },
  });

  void sendPushToUser({
    userId: result.collectorId,
    title: `Hub Drop-Off Verified (+${result.collectorPointsAwarded} pts)`,
    body: `${hubVerifiedWeightKg} kg verified at hub for "${result.fullPost.title}".`,
    url: "/dashboard/collector",
    data: {
      type: "HUB_VERIFIED",
      postId,
    },
  });

  return {
    post: serializeWastePost(result.fullPost, {
      userId: adminId,
      role: "ADMIN",
      lookup,
    }),
    collectorPointsAwarded: result.collectorPointsAwarded,
  };
}
