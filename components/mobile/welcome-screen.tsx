"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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

const PREVIEW_WEIGHT_KG: Record<WasteCategory, number> = {
  PLASTIC: 12,
  PAPER_CARDBOARD: 18,
  METAL_IRON: 8,
  GLASS: 15,
  E_WASTE: 5,
};

export function WelcomeScreen({ rates }: { rates: RateRow[] }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const didRedirectRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [isDocHidden, setIsDocHidden] = useState(false);

  useEffect(() => {
    const onVisibilityChange = () => {
      setIsDocHidden(document.hidden);
    };
    setIsDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (rates.length <= 1 || autoPaused || isDocHidden) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % rates.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [rates.length, autoPaused, isDocHidden]);

  useEffect(() => {
    if (!loading && user && !didRedirectRef.current) {
      didRedirectRef.current = true;
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, router]);

  const activeRate = rates[activeIndex] ?? rates[0];
  const activeMeta = activeRate
    ? WASTE_CATEGORY_META[activeRate.category]
    : null;
  const sampleWeight = activeRate
    ? (PREVIEW_WEIGHT_KG[activeRate.category] ?? 10)
    : 12;
  const samplePrice = activeRate
    ? Math.round((activeRate.minPriceBdt + activeRate.maxPriceBdt) / 2)
    : 42;
  const samplePayout = samplePrice * sampleWeight;
  const sampleBidders = 2 + (activeIndex % 3);

  if (loading || user) {
    return (
      <div className="min-h-[100dvh] bg-ledger-surface md:flex md:items-center md:justify-center md:bg-[#F1F3F2] md:px-4 md:py-6">
        <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-surface px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 max-md:shadow-none md:min-h-[680px] md:rounded-[28px] md:border md:border-black/[0.06] md:p-6 md:shadow-[0_20px_60px_-20px_rgba(15,23,42,0.12)]">
          <header className="flex items-center justify-between py-1">
            <Brand />
          </header>
          <div className="my-auto space-y-4 py-6">
            <HeroLedgerSkeleton />
            <ListingCardSkeleton />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-ledger-surface md:flex md:items-center md:justify-center md:bg-[#F1F3F2] md:px-4 md:py-6">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col justify-between gap-5 bg-ledger-surface px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 max-md:shadow-none md:min-h-0 md:gap-6 md:rounded-[28px] md:border md:border-black/[0.06] md:p-6 md:shadow-[0_20px_60px_-20px_rgba(15,23,42,0.12)]">
        <header className="eco-fade-up flex items-center justify-between">
          <Brand />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ledger-border bg-ledger-recessed px-2.5 py-1 text-[11px] font-medium text-ledger-secondary">
            <MapPin size={12} className="text-ledger-forest" aria-hidden="true" />
            Dhaka, BD
          </span>
        </header>

        <section className="space-y-5">
          <div
            style={{ animationDelay: "40ms" }}
            className="eco-fade-up relative overflow-hidden rounded-2xl bg-[#065F46] p-4 text-white shadow-[0_12px_28px_-12px_rgba(6,95,70,0.45)]"
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 text-white/[0.07]"
              viewBox="0 0 120 120"
              fill="none"
            >
              <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="1" />
              <circle cx="60" cy="60" r="34" stroke="currentColor" strokeWidth="1" />
              <path d="M8 60H112M60 8V112" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="relative flex items-center justify-between gap-2">
              <span
                key={activeRate?.category ?? "default-title"}
                style={{ animationDuration: "220ms" }}
                className="eco-fade-up text-xs font-medium text-white/85"
              >
                {activeMeta ? `Sorted ${activeMeta.label}` : "Sorted PET Plastic"} ·{" "}
                <span className="tabular-nums">{sampleWeight} kg</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#065F46]">
                <span
                  aria-hidden="true"
                  className="eco-dot-pulse h-1.5 w-1.5 rounded-full bg-[#065F46]"
                />
                LIVE BIDS
              </span>
            </div>

            <div
              key={`${activeRate?.category ?? "default"}-price`}
              style={{ animationDuration: "220ms" }}
              className="eco-fade-up relative mt-3.5 flex items-baseline justify-between gap-3"
            >
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[32px] font-bold leading-none tracking-tight tabular-nums">
                  ৳{samplePrice}
                </span>
                <span className="font-mono text-xs font-medium text-white/75">
                  / kg
                </span>
              </div>
              <span className="font-mono text-xs font-medium text-emerald-100 tabular-nums">
                Est. ৳{samplePayout} payout
              </span>
            </div>

            <div className="relative mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-[11px] font-medium text-white/85">
              <span className="tabular-nums">{sampleBidders} verified buyers bidding</span>
              <span className="font-mono text-white/95">Pickup today</span>
            </div>

            {rates.length > 1 && !autoPaused && !isDocHidden ? (
              <div
                key={activeIndex}
                aria-hidden="true"
                className="eco-progress absolute inset-x-0 bottom-0 h-[2px] bg-emerald-200/70"
              />
            ) : null}
          </div>

          <div style={{ animationDelay: "80ms" }} className="eco-fade-up">
            <h1 className="text-[27px] font-bold leading-[1.14] tracking-[-0.03em] text-ledger-ink">
              Turn household waste into doorstep cash.
            </h1>
            <p className="mt-2 text-[14px] leading-[1.45] text-ledger-secondary">
              Post sorted plastic, paper, or metal. Local verified buyers bid per kg and pick it up.
            </p>
          </div>

          <div style={{ animationDelay: "120ms" }} className="eco-fade-up">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-ledger-ink">
                Today&apos;s rates
              </span>
              <span className="font-mono text-[11px] font-medium text-ledger-muted">
                BDT / kg
              </span>
            </div>
            <div className="eco-mask-fade-r no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pr-10 md:-mx-6 md:px-6 md:pr-12">
              {rates.map((rate, idx) => {
                const meta = WASTE_CATEGORY_META[rate.category];
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={rate.category}
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setAutoPaused(true);
                    }}
                    className={`shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                      isSelected
                        ? "border-ledger-forest bg-ledger-surface ring-1 ring-ledger-forest/30"
                        : "border-ledger-border bg-ledger-recessed hover:border-ledger-forest/40"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: meta.swatchColor }}
                      />
                      <span className="text-xs font-semibold text-ledger-ink">
                        {meta.shortLabel}
                      </span>
                    </div>
                    <span className="mt-1 block font-mono text-[12px] font-semibold tabular-nums text-ledger-forest">
                      ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <footer style={{ animationDelay: "160ms" }} className="eco-fade-up space-y-2.5">
          <Link
            href="/register"
            className="group flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-ledger-forest px-4 text-[15px] font-semibold text-ledger-forestInk transition-[transform,background-color] duration-150 hover:bg-ledger-forestHover active:scale-[0.98]"
          >
            Get Started
            <ArrowRight
              size={17}
              aria-hidden="true"
              className="transition-transform duration-150 group-hover:translate-x-0.5"
            />
          </Link>
          <Link
            href="/login"
            className="flex h-12 w-full items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface px-4 text-[14px] font-medium text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98]"
          >
            I already have an account
          </Link>
          <p className="pt-0.5 text-center text-[11px] text-ledger-muted">
            NID-verified buyers · Digital scale · Cash or bKash
          </p>
        </footer>
      </main>
    </div>
  );
}
