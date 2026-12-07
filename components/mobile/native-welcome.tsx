"use client";

import { ArrowRight, Download, Home, Recycle } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/i18n/language-provider";
import { ApkDownloadCard } from "@/components/mobile/apk-download-card";
import { SmartMinimalHeader } from "@/components/mobile/minimal-header";
import type { ApkReleaseSummary } from "@/lib/app-release-shared";
import { triggerHaptic } from "@/lib/native";
import type { WasteCategory } from "@/types/marketplace";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

export function NativeWelcome({
  rates: _rates,
  apkRelease = null,
  showApkDownload = false,
}: {
  rates?: RateRow[];
  apkRelease?: ApkReleaseSummary | null;
  showApkDownload?: boolean;
}) {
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

      {/* Smart Minimal Header */}
      <SmartMinimalHeader
        title="ReValue"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500"
            />
            {lang === "bn" ? "ঢাকা · লাইভ" : "Dhaka · Live"}
          </span>
        }
        extraRight={
          showApkDownload ? (
            <Link
              href="/download"
              onClick={() => void triggerHaptic("light")}
              aria-label={t.nav.downloadApk}
              className="ml-0.5 inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-ledger-glassBorder bg-ledger-forest/10 px-2.5 text-xs font-bold text-ledger-accentInk transition hover:bg-ledger-forest/15 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              <Download size={13} aria-hidden="true" className="shrink-0" />
              <span>{t.download.headerApkPill}</span>
            </Link>
          ) : null
        }
      />

      {/* Centered Animated Hero Statement */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-6 text-center">
        <div
          aria-hidden="true"
          className="eco-float pointer-events-none absolute h-48 w-48 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(16,185,129,0.32) 0%, transparent 70%)",
          }}
        />
        <div className="relative mx-auto flex w-full max-w-[360px] flex-col items-center">
          <h1 className="text-[32px] font-extrabold leading-[1.12] tracking-[-0.035em] text-balance sm:text-[38px]">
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
            className="eco-line-expand mt-4 h-1 w-14 rounded-full bg-gradient-to-r from-emerald-700 via-emerald-500 to-emerald-400"
          />

          {showApkDownload ? (
            <div
              style={{ animationDelay: "340ms" }}
              className="eco-fade-up mt-6 flex w-full justify-center"
            >
              <ApkDownloadCard release={apkRelease} variant="hero" />
            </div>
          ) : null}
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
              href="/register?role=COLLECTOR"
              onClick={() => void triggerHaptic("light")}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98]"
            >
              <Recycle size={13} className="text-ledger-accentInk" aria-hidden="true" />
              {t.roles.COLLECTOR}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
