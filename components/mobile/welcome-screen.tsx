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
      <div className="min-h-[100dvh] bg-ledger-canvas md:flex md:items-center md:justify-center md:bg-ledger-recessed md:px-4 md:py-6">
        <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-canvas px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 md:min-h-[680px] md:rounded-2xl md:border md:border-ledger-border md:p-6">
          <header className="flex items-center justify-between py-1">
            <Brand />
          </header>
          <div className="my-auto space-y-6 py-6">
            <HeroLedgerSkeleton />
            <ListingCardSkeleton />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas md:flex md:items-center md:justify-center md:bg-ledger-recessed md:px-4 md:py-6">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col justify-between gap-8 bg-ledger-canvas px-5 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 md:min-h-[680px] md:rounded-2xl md:border md:border-ledger-border md:p-6">
        <header className="flex items-center justify-between">
          <Brand />
        </header>

        <section className="space-y-8">
          <div className="space-y-2">
            <h1 className="text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ledger-ink">
              Sell household recyclables locally.
            </h1>
            <p className="text-sm leading-relaxed text-ledger-secondary">
              Post sorted plastic, paper, or metal and compare per-kg offers from nearby buyers.
            </p>
          </div>

          <div className="rounded-xl bg-ledger-recessed">
            <div className="flex items-center justify-between border-b border-ledger-border px-4 py-2.5">
              <span className="text-xs font-semibold text-ledger-ink">
                Today&apos;s rates
              </span>
              <span className="font-mono text-[11px] text-ledger-muted">
                BDT / kg
              </span>
            </div>
            <div className="divide-y divide-ledger-border">
              {rates.map((rate) => {
                const meta = WASTE_CATEGORY_META[rate.category];
                return (
                  <div
                    key={rate.category}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="text-xs font-medium text-ledger-ink">
                      {meta.shortLabel}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-ledger-ink">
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
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ledger-forest px-4 text-sm font-semibold text-ledger-forestInk transition-[transform,background-color] duration-150 hover:bg-ledger-forestHover active:scale-[0.98]"
          >
            Get started
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/login"
            className="flex h-12 w-full items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface px-4 text-sm font-medium text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98]"
          >
            Sign in
          </Link>
        </footer>
      </main>
    </div>
  );
}
