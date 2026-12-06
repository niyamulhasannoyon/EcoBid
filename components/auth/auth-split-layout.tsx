"use client";

import { Download, KeyRound, Scale, ShieldCheck, Smartphone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { TabVisibilityWatcher } from "@/components/marketing/gradient-blob";
import { HeroOfferStack } from "@/components/marketing/hero-offer-stack";
import { SmartMinimalHeader } from "@/components/mobile/minimal-header";
import { Brand } from "@/components/site/brand";
import { isNativePlatform, triggerHaptic } from "@/lib/native";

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
  const [showWebApkLink, setShowWebApkLink] = useState(false);

  useEffect(() => {
    setShowWebApkLink(!isNativePlatform());
  }, []);

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas text-ledger-ink lg:grid lg:grid-cols-12">
      <TabVisibilityWatcher />

      {/* Left / Main Form Column */}
      <div className="flex min-h-[100dvh] flex-col lg:col-span-6">
        <SmartMinimalHeader
          title="ReValue"
          subtitle={mode === "login" ? t.common.signIn : t.common.createAccount}
          backHref={backHref}
          backLabel={t.notFound.goHome}
        />

        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] sm:px-8 sm:py-8">
          <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-soft max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none sm:p-7">
            {children}
          </div>

          {showWebApkLink ? (
            <div className="mt-5 flex justify-center lg:hidden">
              <Link
                href="/download"
                onClick={() => void triggerHaptic("light")}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-ledger-border bg-ledger-surface/90 px-4 text-xs font-medium text-ledger-secondary shadow-ledger transition hover:border-ledger-forest/35 hover:text-ledger-ink active:scale-[0.98]"
              >
                <Smartphone size={14} className="shrink-0 text-ledger-accentInk" aria-hidden="true" />
                <span>{t.download.authPrompt}</span>
                <span className="inline-flex items-center gap-1 font-bold text-ledger-accentInk">
                  <Download size={12} aria-hidden="true" />
                  {t.download.authCta}
                </span>
              </Link>
            </div>
          ) : null}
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
