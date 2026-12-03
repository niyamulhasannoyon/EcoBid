"use client";

import { ArrowLeft, KeyRound, Scale, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { TabVisibilityWatcher } from "@/components/marketing/gradient-blob";
import { HeroOfferStack } from "@/components/marketing/hero-offer-stack";
import { Brand } from "@/components/site/brand";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";

interface AuthSplitLayoutProps {
  children: ReactNode;
  mode: "login" | "register";
  backHref?: string;
}

export function AuthSplitLayout({
  children,
  mode,
  backHref = "/",
}: AuthSplitLayoutProps) {
  const { lang, t } = useLanguage();

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas text-ledger-ink lg:grid lg:grid-cols-12">
      <TabVisibilityWatcher />

      {/* Left / Main Form Column */}
      <div className="flex min-h-[100dvh] flex-col px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] sm:px-8 lg:col-span-6 lg:px-10 xl:px-14">
        <header className="mx-auto flex w-full max-w-[460px] shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href={backHref}
              aria-label={t.notFound.goHome}
              className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
            <Brand compact />
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle size="md" />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-6 sm:py-8">
          <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-soft max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none sm:p-7">
            {children}
          </div>
        </main>
      </div>

      {/* Right Desktop Brand Panel (hidden on mobile/tablet) */}
      <aside
        aria-label="ReValue trust highlights"
        className="relative hidden overflow-hidden bg-hero-gradient p-10 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:p-14"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.16) 0%, transparent 70%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(52,211,153,0.22) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <Brand inverted subtitle={t.brand.tagline} />
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/95">
            <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" />
            {lang === "bn" ? "ঢাকা · ৳/কেজি" : "Dhaka · BDT/kg"}
          </span>
        </div>

        <div className="relative z-10 my-auto py-8">
          <div className="mb-6 max-w-md">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
              {mode === "login"
                ? lang === "bn"
                  ? "আপনার এলাকার বাতিল জিনিসের হিসাব, পিকআপের জন্য প্রস্তুত।"
                  : "Your local scrap ledger, ready for pickup."
                : lang === "bn"
                  ? "ঢাকার প্রতিটি এলাকায় কেজি প্রতি ন্যায্য দাম।"
                  : "Fair per-kg pricing for every Dhaka neighborhood."}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-white/80">
              {mode === "login"
                ? lang === "bn"
                  ? "চলমান অফার দেখুন, ৪-সংখ্যার ওটিপি দিয়ে পিকআপ যাচাই করুন এবং স্বচ্ছভাবে পেমেন্ট নিন।"
                  : "Track active bids, verify collector arrival with your 4-digit OTP, and settle payments transparently."
                : lang === "bn"
                  ? "বাসাবাড়ি ও এনআইডি-ভেরিফায়েড রিসাইক্লারদের সাথে নিরাপদে প্লাস্টিক, কাগজ, লোহা, কাচ ও ই-বর্জ্য লেনদেন করুন।"
                  : "Join households and NID-screened recyclers trading plastic, paper, metal, glass, and e-waste safely."}
            </p>
          </div>

          <div className="pointer-events-none select-none">
            <HeroOfferStack />
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 border-t border-white/15 pt-5 text-xs">
          <div className="flex items-center gap-2 text-white/90">
            <ShieldCheck size={16} className="shrink-0 text-emerald-300" aria-hidden="true" />
            <span className="font-medium">
              {lang === "bn" ? "ভেরিফায়েড ক্রেতা" : "NID-verified buyers"}
            </span>
          </div>
          <div className="flex items-center gap-2 text-white/90">
            <KeyRound size={16} className="shrink-0 text-emerald-300" aria-hidden="true" />
            <span className="font-medium">
              {lang === "bn" ? "৪-সংখ্যার পিকআপ ওটিপি" : "4-digit pickup OTP"}
            </span>
          </div>
          <div className="flex items-center gap-2 text-white/90">
            <Scale size={16} className="shrink-0 text-emerald-300" aria-hidden="true" />
            <span className="font-medium">
              {lang === "bn" ? "লাইভ ৳/কেজি দর" : "Real-time ৳/kg"}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
