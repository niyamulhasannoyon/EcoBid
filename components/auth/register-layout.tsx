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
    <div className="min-h-[100dvh] bg-ledger-canvas md:flex md:items-center md:justify-center md:bg-ledger-recessed md:px-4 md:py-6">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-canvas px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 md:max-h-[calc(100dvh-3rem)] md:min-h-0 md:overflow-y-auto md:rounded-2xl md:border md:border-ledger-border md:p-6">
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
