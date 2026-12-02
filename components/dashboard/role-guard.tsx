"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Brand } from "@/components/site/brand";
import {
  HeroLedgerSkeleton,
  ListingCardSkeleton,
} from "@/components/ui/skeleton";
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
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (loading || redirectedRef.current) return;
    if (!user) {
      redirectedRef.current = true;
      router.replace("/login");
      return;
    }
    if (user.role !== requiredRole) {
      redirectedRef.current = true;
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, requiredRole, router]);

  if (loading || !user || user.role !== requiredRole) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-ledger-canvas px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-8 md:border-x md:border-ledger-border">
        <div className="flex h-14 items-center justify-between border-b border-ledger-border pb-2">
          <Brand compact href="/" />
        </div>
        <div className="mt-5 space-y-4">
          <HeroLedgerSkeleton />
          <ListingCardSkeleton />
          <ListingCardSkeleton />
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
