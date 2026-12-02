"use client";

import {
  ArrowRight,
  Check,
  Home,
  KeyRound,
  MapPin,
  Recycle,
  Scale,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { Brand } from "@/components/site/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import type { WasteCategory } from "@/types/marketplace";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

const SLIDES = [
  {
    id: "bids",
    pill: "Live ৳/kg",
    title: "Compare real bids from nearby buyers",
    subtitle:
      "Post sorted plastic, cartons, metal, glass, or e-waste and get competing per-kg offers.",
    icon: Scale,
  },
  {
    id: "verified",
    pill: "NID Checked",
    title: "Every collector is NID-verified",
    subtitle:
      "Recyclers submit their National ID and service radius before placing any bid.",
    icon: ShieldCheck,
  },
  {
    id: "otp",
    pill: "4-Digit OTP",
    title: "Scale-checked & OTP-secured",
    subtitle:
      "Confirm the digital weight at pickup and settle in Cash, bKash, or Nagad with your OTP.",
    icon: KeyRound,
  },
] as const;

export function NativeWelcome({ rates }: { rates: RateRow[] }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const current = SLIDES[slideIdx];
  const SlideIcon = current.icon;

  return (
    <div className="flex min-h-[100dvh] flex-col justify-between bg-ledger-canvas text-ledger-ink">
      {/* Native Top App Bar */}
      <header className="flex items-center justify-between gap-2 px-4 pt-[max(0.85rem,env(safe-area-inset-top,0px))] pb-2">
        <Brand compact />
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ledger-glassBorder bg-ledger-surface px-2.5 py-1 text-[11px] font-semibold text-ledger-secondary shadow-ledger">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="eco-pulse-paused absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Dhaka · Live
          </span>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col justify-center gap-5 px-4 py-3">
        {/* Compact App Showcase Card */}
        <section className="relative overflow-hidden rounded-3xl bg-hero-gradient p-5 text-white shadow-elevated">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 70%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
              <SlideIcon size={13} aria-hidden="true" />
              {current.pill}
            </span>
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Highlights">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === slideIdx}
                  aria-label={s.pill}
                  onClick={() => {
                    void triggerHaptic("light");
                    setSlideIdx(idx);
                  }}
                  className={`h-2 rounded-full transition-all duration-200 ${
                    idx === slideIdx ? "w-6 bg-white" : "w-2 bg-white/40"
                  }`}
                />
              ))}
            </div>
          </div>

          <div key={current.id} className="eco-fade-in relative z-10 mt-4">
            <h1 className="text-[24px] font-extrabold leading-[1.15] tracking-tight">
              {current.title}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/85">
              {current.subtitle}
            </p>
          </div>

          {/* Mini live offer ticket inside hero card */}
          <div className="relative z-10 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/20 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold text-white">
                  Rahim Traders
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                  <Check size={10} strokeWidth={2.8} aria-hidden="true" />
                  NID
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/75">
                <MapPin size={11} aria-hidden="true" /> 2.1 km · OTP 4829
              </p>
            </div>
            <span className="shrink-0 font-mono text-base font-bold tabular-nums text-emerald-200">
              ৳38/kg
            </span>
          </div>

          <div className="relative z-10 mt-3 grid grid-cols-3 gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  setSlideIdx(idx);
                }}
                className={`min-h-[34px] rounded-xl px-2 text-[11px] font-semibold transition ${
                  idx === slideIdx
                    ? "bg-white text-emerald-950"
                    : "bg-white/10 text-white/85 hover:bg-white/20"
                }`}
              >
                {s.pill}
              </button>
            ))}
          </div>
        </section>

        {/* Compact Horizontal Rates Strip */}
        <section aria-label="Today's rates">
          <div className="mb-2 flex items-center justify-between px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ledger-secondary">
              Today&apos;s Dhaka rates
            </h2>
            <span className="font-mono text-[11px] font-semibold text-ledger-muted">
              BDT / kg
            </span>
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1">
            {rates.map((rate) => {
              const meta = WASTE_CATEGORY_META[rate.category];
              return (
                <div
                  key={rate.category}
                  className="flex w-[134px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${meta.swatchColor}16` }}
                    >
                      <WasteCategoryGlyph category={rate.category} size={17} />
                    </span>
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.swatchColor }}
                    />
                  </div>
                  <p className="mt-2.5 text-xs font-bold text-ledger-ink">
                    {meta.shortLabel}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Pinned Thumb-Zone Action Dock */}
      <footer className="border-t border-ledger-border bg-ledger-surface/95 px-4 pt-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))] backdrop-blur-md">
        <div className="space-y-2.5">
          <Link
            href="/register"
            onClick={() => void triggerHaptic("light")}
            className="eco-btn-shimmer flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ledger-forest px-4 text-[15px] font-semibold text-ledger-forestInk shadow-soft transition active:scale-[0.98]"
          >
            Create account
            <ArrowRight size={17} aria-hidden="true" />
          </Link>

          <Link
            href="/login"
            onClick={() => void triggerHaptic("light")}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-ledger-border bg-ledger-canvas px-4 text-sm font-semibold text-ledger-ink transition active:scale-[0.98]"
          >
            Sign in
          </Link>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <Link
              href="/register?role=HOUSEHOLD"
              onClick={() => void triggerHaptic("light")}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary active:scale-[0.98]"
            >
              <Home size={13} className="text-ledger-accentInk" aria-hidden="true" />
              Household
            </Link>
            <Link
              href="/register?role=RECYCLER"
              onClick={() => void triggerHaptic("light")}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary active:scale-[0.98]"
            >
              <Recycle size={13} className="text-ledger-accentInk" aria-hidden="true" />
              Recycler
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
