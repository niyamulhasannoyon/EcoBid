import type { Prisma } from "@prisma/client";
import type { User } from "@/types/auth";

type UserWithRecycler = Prisma.UserGetPayload<{
  include: { recycler: true };
}>;

export function toPublicUser(user: UserWithRecycler): User {
  return {
    id: user.id,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    area: user.area,
    role: user.role,
    recyclerProfile: user.recycler
      ? {
          businessName: user.recycler.businessName,
          serviceRadiusKm: user.recycler.serviceRadiusKm,
          verificationStatus: user.recycler.verificationStatus,
        }
      : null,
  };
}
