"use client";

import {
  ArrowRight,
  Home,
  KeyRound,
  Recycle,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/site/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { triggerHaptic } from "@/lib/native";
import type { WasteCategory } from "@/types/marketplace";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

const HIGHLIGHTS = [
  {
    id: "bids",
    title: "Live ৳/kg Bids",
    description: "Compare competing per-kg offers from nearby buyers.",
    icon: Scale,
    delay: "240ms",
  },
  {
    id: "verified",
    title: "NID-Verified Buyers",
    description: "Every collector is identity-checked before bidding.",
    icon: ShieldCheck,
    delay: "310ms",
  },
  {
    id: "otp",
    title: "4-Digit OTP Handover",
    description: "Scale-checked pickup settled in Cash, bKash, or Nagad.",
    icon: KeyRound,
    delay: "380ms",
  },
] as const;

export function NativeWelcome({ rates: _rates }: { rates?: RateRow[] }) {
  void _rates;

  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-between overflow-x-clip bg-ledger-canvas text-ledger-ink">
      {/* Subtle Ambient Top Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(16,185,129,0.28) 0%, transparent 70%)",
        }}
      />

      {/* Native Top App Bar (Menu) */}
      <header className="relative z-10 flex items-center justify-between gap-2 border-b border-ledger-border/60 bg-ledger-canvas/80 px-4 pt-[max(0.85rem,env(safe-area-inset-top,0px))] pb-3 backdrop-blur-md">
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

      {/* Clean, Animated Editorial Hero Content */}
      <main className="relative z-10 flex flex-1 flex-col justify-center px-5 py-6">
        <div className="mx-auto w-full max-w-md">
          <div
            style={{ animationDelay: "0ms" }}
            className="eco-fade-up inline-flex items-center gap-1.5 rounded-full border border-ledger-glassBorder bg-ledger-surface px-3 py-1.5 text-[11px] font-semibold text-ledger-accentInk shadow-ledger"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>Verified Local Scrap Exchange</span>
          </div>

          <h1
            style={{ animationDelay: "80ms" }}
            className="eco-fade-up mt-4 text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ledger-ink"
          >
            Turn household scrap into{" "}
            <span className="eco-hero-gradient-text">
              transparent ৳/kg bids.
            </span>
          </h1>

          <p
            style={{ animationDelay: "160ms" }}
            className="eco-fade-up mt-3.5 text-sm leading-relaxed text-ledger-secondary"
          >
            Post sorted plastic, paper, metal, glass, or e-waste in seconds and
            choose the best local offer with secure pickup.
          </p>

          {/* Animated Key Highlights */}
          <ul className="mt-6 space-y-2.5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.id}
                  style={{ animationDelay: item.delay }}
                  className="eco-fade-up flex items-start gap-3 rounded-2xl border border-ledger-border/80 bg-ledger-surface/90 p-3.5 shadow-ledger transition-transform duration-200 active:scale-[0.99]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ledger-forest/10 text-ledger-accentInk">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold tracking-tight text-ledger-ink">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-ledger-muted">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </main>

      {/* Pinned Thumb-Zone Action Dock */}
      <footer
        style={{ animationDelay: "420ms" }}
        className="eco-fade-up relative z-10 border-t border-ledger-border bg-ledger-surface/95 px-4 pt-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))] backdrop-blur-md"
      >
        <div className="mx-auto max-w-md space-y-2.5">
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
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98]"
            >
              <Home size={13} className="text-ledger-accentInk" aria-hidden="true" />
              Household
            </Link>
            <Link
              href="/register?role=RECYCLER"
              onClick={() => void triggerHaptic("light")}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98]"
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
