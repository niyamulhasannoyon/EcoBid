import type { Prisma } from "@prisma/client";
import type { User } from "@/types/auth";

export type UserWithCollector = Prisma.UserGetPayload<{
  include: {
    collector: {
      include: {
        assignedHub: true;
      };
    };
  };
}>;

export function toPublicUser(user: UserWithCollector): User {
  return {
    id: user.id,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    area: user.area,
    lat: user.lat ?? null,
    lng: user.lng ?? null,
    role: user.role,
    ratingAvg: user.ratingAvg,
    ratingCount: user.ratingCount,
    rewardPoints: user.rewardPoints,
    lifetimePointsEarned: user.lifetimePointsEarned,
    isSuspended: user.isSuspended,
    commentBannedUntil: user.commentBannedUntil
      ? user.commentBannedUntil.toISOString()
      : null,
    collectorProfile: user.collector
      ? {
          businessName: user.collector.businessName,
          nidNumber: user.collector.nidNumber,
          nidPhotoUrl: user.collector.nidPhotoUrl ?? null,
          serviceRadiusKm: user.collector.serviceRadiusKm,
          assignedHubId: user.collector.assignedHubId ?? null,
          assignedHub: user.collector.assignedHub
            ? {
                id: user.collector.assignedHub.id,
                name: user.collector.assignedHub.name,
                area: user.collector.assignedHub.area,
                address: user.collector.assignedHub.address,
                lat: user.collector.assignedHub.lat ?? null,
                lng: user.collector.assignedHub.lng ?? null,
                isActive: user.collector.assignedHub.isActive,
              }
            : null,
          vehicleType: user.collector.vehicleType,
          isAvailable: user.collector.isAvailable,
          verificationStatus: user.collector.verificationStatus,
          verifiedAt: user.collector.verifiedAt
            ? user.collector.verifiedAt.toISOString()
            : null,
        }
      : null,
  };
}
