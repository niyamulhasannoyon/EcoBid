"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { RegisterForm } from "@/components/auth/register-form";
import { Brand } from "@/components/site/brand";
import { getDashboardPathForRole } from "@/lib/geo";

export function RegisterLayout({
  initialRole,
}: {
  initialRole: "HOUSEHOLD" | "RECYCLER";
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const didRedirectRef = useRef(false);

  useEffect(() => {
    if (!loading && user && !didRedirectRef.current) {
      didRedirectRef.current = true;
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-[100dvh] bg-ledger-surface md:flex md:items-center md:justify-center md:bg-[#F1F3F2] md:px-4 md:py-6">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-surface px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 max-md:shadow-none md:max-h-[calc(100dvh-3rem)] md:min-h-0 md:overflow-y-auto md:rounded-[28px] md:border md:border-black/[0.06] md:p-6 md:shadow-[0_20px_60px_-20px_rgba(15,23,42,0.12)]">
        <header className="flex shrink-0 items-center justify-between">
          <Link
            href="/"
            aria-label="Back to welcome"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-[0.98]"
          >
            <ArrowLeft size={20} />
          </Link>
          <Brand compact />
          <div className="w-11" aria-hidden="true" />
        </header>

        <div className="flex-1 pt-5">
          <RegisterForm initialRole={initialRole} />
        </div>
      </main>
    </div>
  );
}
