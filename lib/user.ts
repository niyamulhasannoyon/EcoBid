import type { Prisma } from "@prisma/client";
import type { User } from "@/types/auth";

export type UserWithRecycler = Prisma.UserGetPayload<{
  include: { recycler: true };
}>;

export function toPublicUser(user: UserWithRecycler): User {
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
    isSuspended: user.isSuspended,
    commentBannedUntil: user.commentBannedUntil
      ? user.commentBannedUntil.toISOString()
      : null,
    recyclerProfile: user.recycler
      ? {
          businessName: user.recycler.businessName,
          nidNumber: user.recycler.nidNumber,
          nidPhotoUrl: user.recycler.nidPhotoUrl ?? null,
          serviceRadiusKm: user.recycler.serviceRadiusKm,
          verificationStatus: user.recycler.verificationStatus,
          verifiedAt: user.recycler.verifiedAt
            ? user.recycler.verifiedAt.toISOString()
            : null,
        }
      : null,
  };
}
