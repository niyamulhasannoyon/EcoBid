"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Brand } from "@/components/site/brand";
import { getDashboardPathForRole } from "@/lib/geo";
import type { UserRole } from "@/types/auth";

export function RoleGuard({
  requiredRole,
  children,
}: {
  requiredRole: UserRole;
  children: ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== requiredRole) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, requiredRole, router]);

  if (loading || !user || user.role !== requiredRole) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center bg-[#09090B] px-4 md:border-x md:border-[#27272A]">
        <Brand />
        <p className="mt-3 text-xs text-[#A1A1AA]">Loading workspace...</p>
      </main>
    );
  }

  return <>{children}</>;
}
