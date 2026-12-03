"use client";

import { ArrowRight, Home, Recycle } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/i18n/language-provider";
import { Brand } from "@/components/site/brand";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { triggerHaptic } from "@/lib/native";
import type { WasteCategory } from "@/types/marketplace";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

export function NativeWelcome({ rates: _rates }: { rates?: RateRow[] }) {
  void _rates;
  const { lang, t } = useLanguage();

  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-between overflow-x-clip bg-ledger-canvas text-ledger-ink">
      {/* Subtle Ambient Top Glow */}
      <div
        aria-hidden="true"
        className="eco-blob-drift pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(16,185,129,0.28) 0%, transparent 70%)",
        }}
      />

      {/* Native Top App Bar (Menu) */}
      <header className="relative z-10 flex items-center justify-between gap-2 border-b border-ledger-border/60 bg-ledger-canvas/80 px-4 pt-[max(0.85rem,env(safe-area-inset-top,0px))] pb-3 backdrop-blur-md">
        <Brand compact />
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ledger-glassBorder bg-ledger-surface px-2 py-1 text-[10px] font-semibold text-ledger-secondary shadow-ledger">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="eco-pulse-paused absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {lang === "bn" ? "ঢাকা · লাইভ" : "Dhaka · Live"}
          </span>
          <LanguageToggle size="md" />
          <ThemeToggle />
        </div>
      </header>

      {/* Centered Animated Hero Statement */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div
          aria-hidden="true"
          className="eco-float pointer-events-none absolute h-48 w-48 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(16,185,129,0.32) 0%, transparent 70%)",
          }}
        />
        <div className="relative mx-auto flex w-full max-w-[340px] flex-col items-center">
          <h1 className="text-[34px] font-extrabold leading-[1.12] tracking-[-0.035em] text-balance sm:text-[38px]">
            {lang === "bn" ? (
              <>
                <span
                  style={{ animationDelay: "60ms" }}
                  className="eco-fade-up block text-ledger-ink"
                >
                  বাতিল জিনিসের
                </span>
                <span
                  style={{ animationDelay: "180ms" }}
                  className="eco-fade-up eco-hero-gradient-text mt-1 block"
                >
                  ন্যায্য দাম।
                </span>
              </>
            ) : (
              <>
                <span
                  style={{ animationDelay: "60ms" }}
                  className="eco-fade-up block text-ledger-ink"
                >
                  Fair value for
                </span>
                <span
                  style={{ animationDelay: "180ms" }}
                  className="eco-fade-up eco-hero-gradient-text mt-1 block"
                >
                  every recyclable.
                </span>
              </>
            )}
          </h1>
          <span
            aria-hidden="true"
            style={{ animationDelay: "300ms" }}
            className="eco-line-expand mt-5 h-1 w-14 rounded-full bg-gradient-to-r from-emerald-700 via-emerald-500 to-emerald-400"
          />
        </div>
      </main>

      {/* Pinned Thumb-Zone Action Dock */}
      <footer
        style={{ animationDelay: "320ms" }}
        className="eco-fade-up relative z-10 border-t border-ledger-border bg-ledger-surface/95 px-4 pt-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))] backdrop-blur-md"
      >
        <div className="mx-auto max-w-md space-y-2.5">
          <Link
            href="/register"
            onClick={() => void triggerHaptic("light")}
            className="eco-btn-shimmer flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ledger-forest px-4 text-[15px] font-semibold text-ledger-forestInk shadow-soft transition active:scale-[0.98]"
          >
            {t.common.createAccount}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>

          <Link
            href="/login"
            onClick={() => void triggerHaptic("light")}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-ledger-border bg-ledger-canvas px-4 text-sm font-semibold text-ledger-ink transition active:scale-[0.98]"
          >
            {t.common.signIn}
          </Link>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <Link
              href="/register?role=HOUSEHOLD"
              onClick={() => void triggerHaptic("light")}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98]"
            >
              <Home size={13} className="text-ledger-accentInk" aria-hidden="true" />
              {t.roles.HOUSEHOLD}
            </Link>
            <Link
              href="/register?role=RECYCLER"
              onClick={() => void triggerHaptic("light")}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98]"
            >
              <Recycle size={13} className="text-ledger-accentInk" aria-hidden="true" />
              {t.roles.RECYCLER}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
