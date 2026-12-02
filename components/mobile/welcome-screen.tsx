"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Brand } from "@/components/site/brand";
import {
  HeroLedgerSkeleton,
  ListingCardSkeleton,
} from "@/components/ui/skeleton";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getDashboardPathForRole } from "@/lib/geo";
import type { WasteCategory } from "@/types/marketplace";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

export function WelcomeScreen({ rates }: { rates: RateRow[] }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const didRedirectRef = useRef(false);

  useEffect(() => {
    if (!loading && user && !didRedirectRef.current) {
      didRedirectRef.current = true;
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, router]);

  if (loading || user) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-ledger-canvas px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] md:border-x md:border-ledger-border">
        <header className="flex items-center justify-between py-2">
          <Brand />
        </header>
        <div className="my-auto space-y-4 py-6">
          <HeroLedgerSkeleton />
          <ListingCardSkeleton />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between bg-ledger-canvas px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] md:border-x md:border-ledger-border">
      <header className="flex items-center justify-between border-b border-ledger-border pb-3">
        <Brand />
        <span className="inline-flex items-center rounded-lg border border-ledger-border bg-ledger-surface px-2.5 py-1 font-mono text-[11px] font-medium text-ledger-secondary shadow-ledger">
          Dhaka · BDT/kg
        </span>
      </header>

      <section className="my-auto py-6">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ledger-ochre">
          Verified Local Scrap Exchange
        </p>
        <h1 className="mt-2 text-[29px] font-bold leading-[1.15] tracking-tight text-ledger-ink">
          Trade household scrap at clear local rates.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-ledger-secondary">
          Post sorted recyclables, compare ৳/kg offers from NID-verified buyers, and confirm weighing with a 4-digit handover OTP.
        </p>

        <div className="mt-6 overflow-hidden rounded-xl border border-ledger-border bg-ledger-surface shadow-ledger">
          <div className="flex items-center justify-between border-b border-ledger-border bg-ledger-recessed/65 px-3.5 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-ledger-ink">
              Commodities Rate Board
            </span>
            <span className="font-mono text-[11px] font-medium tabular-nums text-ledger-muted">
              BDT / kg
            </span>
          </div>
          <div className="divide-y divide-ledger-border">
            {rates.map((rate) => {
              const meta = WASTE_CATEGORY_META[rate.category];
              return (
                <div
                  key={rate.category}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.swatchColor }}
                    />
                    <div className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-ledger-ink">
                        {meta.label}
                      </span>
                      <span className="block truncate text-[11px] text-ledger-muted">
                        {meta.examples}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[13px] font-semibold tabular-nums text-ledger-forest">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="space-y-2.5">
        <Link
          href="/register"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-ledger-forest bg-ledger-forest px-4 text-sm font-semibold text-ledger-forestInk transition active:scale-[0.98] hover:bg-ledger-forestHover"
        >
          Create Account <ArrowRight size={16} />
        </Link>
        <Link
          href="/login"
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface px-4 text-sm font-semibold text-ledger-ink shadow-ledger transition active:scale-[0.98] hover:bg-ledger-recessed"
        >
          Sign In
        </Link>
      </footer>
    </main>
  );
}
