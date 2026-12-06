"use client";

import {
  ArrowRight,
  CheckCircle2,
  Download,
  Heart,
  Home,
  KeyRound,
  MapPin,
  MessageCircle,
  Recycle,
  Scale,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/i18n/language-provider";
import {
  GradientBlob,
  TabVisibilityWatcher,
} from "@/components/marketing/gradient-blob";
import { HeroOfferStack } from "@/components/marketing/hero-offer-stack";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { Brand, BrandMark } from "@/components/site/brand";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { CountUp } from "@/components/ui/count-up";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { Reveal } from "@/components/ui/reveal";
import {
  HeroLedgerSkeleton,
  ListingCardSkeleton,
  SkeletonBlock,
} from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import type { ApkReleaseSummary } from "@/lib/app-release-shared";
import { getCategoryMeta, getPickupWindowLabel } from "@/lib/i18n";
import { getDashboardPathForRole } from "@/lib/geo";
import { isNativePlatform } from "@/lib/native";
import type { AnonymizedTeaserItem } from "@/types/community";
import type { WasteCategory } from "@/types/marketplace";
import { NativeWelcome } from "@/components/mobile/native-welcome";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

type InfoModalType = "support" | "terms" | "privacy" | null;

function NativeWelcomeSkeleton() {
  return (
    <div className="flex min-h-[100dvh] flex-col justify-between bg-ledger-canvas text-ledger-ink">
      <header className="border-b border-ledger-border/80 bg-ledger-canvas pt-[env(safe-area-inset-top,0px)]">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2.5">
            <BrandMark size={32} />
            <div className="space-y-1">
              <SkeletonBlock className="h-3.5 w-16 rounded-md" />
              <SkeletonBlock className="h-2.5 w-20 rounded-md" />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <SkeletonBlock className="h-7 w-11 rounded-full" />
            <SkeletonBlock className="h-9 w-9 rounded-full" />
          </div>
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-10">
        <div className="flex w-full max-w-[340px] flex-col items-center gap-3">
          <SkeletonBlock className="h-10 w-56 rounded-2xl" />
          <SkeletonBlock className="h-10 w-64 rounded-2xl" />
          <SkeletonBlock className="mt-2 h-1 w-14 rounded-full" />
        </div>
      </main>
      <footer className="border-t border-ledger-border bg-ledger-surface/95 px-4 pt-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom,0px))]">
        <div className="mx-auto max-w-md space-y-2.5">
          <SkeletonBlock className="h-[52px] w-full rounded-2xl" />
          <SkeletonBlock className="h-12 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <SkeletonBlock className="h-10 w-full rounded-xl" />
            <SkeletonBlock className="h-10 w-full rounded-xl" />
          </div>
        </div>
      </footer>
    </div>
  );
}

export function WelcomeScreen({
  rates,
  teasers = [],
  apkVersion = null,
  apkRelease = null,
}: {
  rates: RateRow[];
  teasers?: AnonymizedTeaserItem[];
  apkVersion?: string | null;
  apkRelease?: ApkReleaseSummary | null;
}) {
  const { user, loading } = useAuth();
  const { lang, t } = useLanguage();
  const router = useRouter();
  const didRedirectRef = useRef(false);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    setIsNative(isNativePlatform());
  }, []);

  useEffect(() => {
    if (!loading && user && !didRedirectRef.current) {
      didRedirectRef.current = true;
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, router]);

  if (loading || user) {
    if (isNative) {
      return <NativeWelcomeSkeleton />;
    }
    return (
      <>
        <div className="md:hidden">
          <NativeWelcomeSkeleton />
        </div>
        <div className="hidden min-h-[100dvh] bg-ledger-canvas md:block">
          <header className="border-b border-ledger-border/80 bg-ledger-surface/90">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:px-8">
              <Brand subtitle={t.brand.networkSubtitle} />
              <div className="flex items-center gap-2">
                <SkeletonBlock className="h-9 w-9 rounded-full" />
                <SkeletonBlock className="h-9 w-9 rounded-full" />
                <SkeletonBlock className="hidden h-9 w-24 rounded-xl lg:block" />
                <SkeletonBlock className="hidden h-9 w-40 rounded-xl sm:block" />
                <SkeletonBlock className="h-9 w-20 rounded-xl" />
              </div>
            </div>
          </header>
          <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-6xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8">
            <div className="my-auto grid grid-cols-1 gap-8 py-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-7">
                <SkeletonBlock className="h-6 w-48 rounded-full" />
                <SkeletonBlock className="h-12 w-full max-w-lg" />
                <SkeletonBlock className="h-5 w-4/5 max-w-md" />
                <div className="flex gap-3 pt-2">
                  <SkeletonBlock className="h-12 w-40 rounded-2xl" />
                  <SkeletonBlock className="h-12 w-32 rounded-2xl" />
                </div>
              </div>
              <div className="space-y-4 lg:col-span-5">
                <HeroLedgerSkeleton />
                <ListingCardSkeleton />
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const resolvedApkVersion =
    apkVersion ?? (apkRelease?.available ? apkRelease.tagName : null);

  if (isNative) {
    return <NativeWelcome rates={rates} showApkDownload={false} />;
  }

  const ceilingPrice = Math.max(
    1,
    ...rates.map((r) => Math.max(r.maxPriceBdt, 1)),
  );

  return (
    <>
      <TabVisibilityWatcher />
      <div className="md:hidden">
        <NativeWelcome
          rates={rates}
          apkRelease={apkRelease}
          showApkDownload={!isNative}
        />
      </div>
      <div className="relative hidden min-h-[100dvh] overflow-x-clip bg-ledger-canvas text-ledger-ink md:block">
        <GradientBlob variant="hero" />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-ledger-border/80 bg-ledger-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:px-8">
          <Brand subtitle={t.brand.networkSubtitle} />

          <nav
            aria-label="Primary"
            className="flex items-center gap-2 sm:gap-2.5"
          >
            <div className="flex items-center gap-1.5">
              <LanguageToggle variant="pill" />
              <ThemeToggle variant="ghost" />
            </div>
            <a
              href="#how-it-works"
              className="hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3 text-[13px] font-medium text-ledger-secondary transition hover:bg-ledger-recessed/70 hover:text-ledger-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus lg:inline-flex"
            >
              {t.nav.howItWorks}
            </a>
            <Link
              href="/download"
              className="hidden h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-ledger-border bg-ledger-surface px-3.5 text-[13px] font-semibold text-ledger-ink shadow-ledger transition-[transform,background-color,border-color,box-shadow] duration-150 hover:border-ledger-forest/35 hover:bg-ledger-recessed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus sm:inline-flex"
            >
              <Download
                size={14}
                aria-hidden="true"
                className="shrink-0 text-ledger-secondary"
              />
              <span>{t.nav.downloadApk}</span>
              {resolvedApkVersion ? (
                <span className="font-mono text-[12px] font-bold tracking-tight text-ledger-ink">
                  {resolvedApkVersion}
                </span>
              ) : null}
            </Link>
            <Link
              href="/login"
              className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-ledger-forest px-4 text-[13px] font-semibold text-ledger-forestInk shadow-sm transition-[transform,background-color,box-shadow] duration-150 hover:bg-ledger-forestHover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              {t.common.signIn}
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-12 lg:px-8 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy & CTAs */}
            <div className="lg:col-span-6">
              <div
                style={{ animationDelay: "0ms" }}
                className="eco-fade-up inline-flex items-center gap-2 rounded-full border border-ledger-glassBorder bg-ledger-surface px-3.5 py-1.5 text-xs font-semibold text-ledger-accentInk shadow-ledger"
              >
                <span>{t.welcome.badge}</span>
              </div>

              <h1
                style={{ animationDelay: "70ms" }}
                className="eco-fade-up mt-5 text-[30px] font-extrabold leading-[1.08] tracking-[-0.035em] text-ledger-ink sm:text-[40px] lg:text-[48px]"
              >
                {lang === "bn" ? (
                  <>
                    বাতিল জিনিসের{" "}
                    <span className="eco-hero-gradient-text">ন্যায্য দাম।</span>
                  </>
                ) : (
                  <>
                    Fair value for{" "}
                    <span className="eco-hero-gradient-text">
                      every recyclable.
                    </span>
                  </>
                )}
              </h1>

              <p
                style={{ animationDelay: "140ms" }}
                className="eco-fade-up mt-4 max-w-xl text-sm leading-relaxed text-ledger-secondary sm:text-base"
              >
                {t.welcome.heroSubtitle}
              </p>

              <div
                style={{ animationDelay: "210ms" }}
                className="eco-fade-up mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
              >
                <Link
                  href="/register"
                  className="eco-btn-shimmer group inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-ledger-forest px-6 text-[15px] font-semibold text-ledger-forestInk shadow-soft transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-ledger-forestHover hover:shadow-glow active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                >
                  <span>{t.common.createAccount}</span>
                  <ArrowRight
                    size={17}
                    aria-hidden="true"
                    className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[52px] shrink-0 items-center justify-center whitespace-nowrap rounded-2xl border border-ledger-border bg-ledger-surface px-6 text-[15px] font-semibold text-ledger-ink shadow-ledger transition-[transform,background-color,border-color] duration-150 hover:border-ledger-forest/35 hover:bg-ledger-recessed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                >
                  {t.common.signIn}
                </Link>
                <Link
                  href="/download"
                  className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-ledger-glassBorder bg-ledger-recessed/70 px-5 text-[15px] font-semibold text-ledger-accentInk transition hover:bg-ledger-recessed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                >
                  <Download size={16} aria-hidden="true" className="shrink-0" />
                  <span>{t.welcome.downloadApk}</span>
                  {resolvedApkVersion ? (
                    <span className="shrink-0 rounded-lg bg-ledger-forest/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-ledger-accentInk">
                      {resolvedApkVersion}
                    </span>
                  ) : null}
                </Link>
              </div>

              {/* Trust row */}
              <ul
                style={{ animationDelay: "280ms" }}
                className="eco-fade-up mt-7 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs font-medium text-ledger-secondary"
              >
                <li className="flex items-center gap-1.5">
                  <ShieldCheck
                    size={15}
                    className="text-ledger-accentInk"
                    aria-hidden="true"
                  />
                  <span>
                    {lang === "bn" ? "এনআইডি-ভেরিফায়েড ক্রেতা" : "NID-verified buyers"}
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <KeyRound
                    size={15}
                    className="text-ledger-accentInk"
                    aria-hidden="true"
                  />
                  <span>
                    {lang === "bn" ? "ওটিপি-সুরক্ষিত পিকআপ" : "OTP-secured pickup"}
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Scale
                    size={15}
                    className="text-ledger-accentInk"
                    aria-hidden="true"
                  />
                  <span>{lang === "bn" ? "লাইভ ৳/কেজি দর" : "Real-time ৳/kg"}</span>
                </li>
              </ul>
            </div>

            {/* Right Animated Offer Stack */}
            <div
              style={{ animationDelay: "180ms" }}
              className="eco-fade-up lg:col-span-6"
            >
              <HeroOfferStack />
            </div>
          </div>
        </section>

        {/* Live Rate Board */}
        <section
          id="rates"
          aria-labelledby="rates-heading"
          className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14"
        >
          <Reveal>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ledger-accentInk">
                  {lang === "bn" ? "লাইভ বাজার সূচক" : "Live market index"}
                </p>
                <h2
                  id="rates-heading"
                  className="mt-1 text-2xl font-extrabold tracking-tight text-ledger-ink sm:text-3xl"
                >
                  {t.welcome.liveRatesTitle}
                </h2>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-ledger-border bg-ledger-surface px-3 py-1.5 font-mono text-xs font-semibold text-ledger-secondary shadow-ledger">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                {lang === "bn" ? "নির্দেশক দর ৳ / কেজি" : "Guide price in BDT / kg"}
              </span>
            </div>
          </Reveal>

          {/* Horizontal scroll on mobile, 5-card grid on desktop */}
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-5">
            {rates.map((rate, index) => {
              const meta = WASTE_CATEGORY_META[rate.category];
              const locMeta = getCategoryMeta(rate.category, lang);
              const minPct = Math.max(
                4,
                Math.min(92, Math.round((rate.minPriceBdt / ceilingPrice) * 100)),
              );
              const maxPct = Math.max(
                minPct + 8,
                Math.min(100, Math.round((rate.maxPriceBdt / ceilingPrice) * 100)),
              );

              return (
                <Reveal
                  key={rate.category}
                  delayMs={index * 60}
                  className="w-[228px] shrink-0 snap-start md:w-auto"
                >
                  <article className="group flex h-full flex-col justify-between rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ledger-forest/30 hover:shadow-soft">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-ledger-border/70"
                          style={{ backgroundColor: `${meta.swatchColor}14` }}
                        >
                          <WasteCategoryGlyph category={rate.category} size={20} />
                        </span>
                      </div>

                      <h3 className="mt-3.5 text-sm font-bold tracking-tight text-ledger-ink">
                        {locMeta.short}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-ledger-muted">
                        {locMeta.examples}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-ledger-border pt-3">
                      <p className="font-mono text-lg font-bold tracking-tight tabular-nums text-ledger-ink">
                        ৳<CountUp value={rate.minPriceBdt} />–
                        <CountUp value={rate.maxPriceBdt} />
                        <span className="ml-0.5 text-xs font-medium text-ledger-muted">
                          {t.common.perKg}
                        </span>
                      </p>
                      {/* Range bar showing min -> max */}
                      <div
                        aria-hidden="true"
                        className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ledger-recessed"
                      >
                        <div
                          className="absolute inset-y-0 rounded-full opacity-85"
                          style={{
                            left: `${minPct * 0.4}%`,
                            width: `${Math.max(18, maxPct - minPct * 0.4)}%`,
                            backgroundColor: meta.swatchColor,
                          }}
                        />
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Anonymized Community Feed Teaser */}
        {teasers.length > 0 ? (
          <section
            aria-labelledby="community-teaser-heading"
            className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
          >
            <Reveal>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-ledger-accentInk">
                    {t.community.title}
                  </p>
                  <h2
                    id="community-teaser-heading"
                    className="mt-1 text-2xl font-extrabold tracking-tight text-ledger-ink sm:text-3xl"
                  >
                    {lang === "bn" ? "এলাকার লাইভ পোস্ট" : "Live neighborhood listings"}
                  </h2>
                </div>
                <Link
                  href="/login"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-ledger-border bg-ledger-surface px-4 text-xs font-bold text-ledger-accentInk shadow-ledger transition hover:bg-ledger-recessed"
                >
                  {lang === "bn"
                    ? "দাম বলতে ও মন্তব্য করতে লগইন করুন"
                    : "Sign in to bid & comment"}{" "}
                  <ArrowRight size={13} />
                </Link>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {teasers.map((item) => {
                const meta = WASTE_CATEGORY_META[item.category];
                const locMeta = getCategoryMeta(item.category, lang);
                return (
                  <Link
                    key={item.id}
                    href={`/community/posts/${item.id}`}
                    className="group flex flex-col justify-between rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger transition hover:-translate-y-0.5 hover:border-ledger-forest/35 hover:shadow-soft"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full border border-ledger-border/70 px-2.5 py-0.5 text-[11px] font-semibold text-ledger-ink"
                          style={{ backgroundColor: `${meta.swatchColor}14` }}
                        >
                          <WasteCategoryGlyph category={item.category} size={13} />
                          {locMeta.short}
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-ledger-ink">
                          {item.estimatedWeightKg} {t.common.kg}
                        </span>
                      </div>
                      <h3 className="mt-2.5 line-clamp-1 text-sm font-bold text-ledger-ink group-hover:text-ledger-accentInk">
                        {item.title}
                      </h3>
                      <p className="mt-1 flex items-center gap-1 text-xs text-ledger-secondary">
                        <MapPin size={12} className="text-ledger-accentInk" />
                        {item.area} · {getPickupWindowLabel(item.pickupWindow, lang)}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-ledger-border/70 pt-3 text-xs">
                      <span className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-ledger-muted">
                        <span className="inline-flex items-center gap-1">
                          <Heart size={12} /> {item.likeCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle size={12} /> {item.commentCount}
                        </span>
                      </span>
                      <span className="font-mono font-bold tabular-nums text-ledger-accentInk">
                        {item.topPricePerKg !== null
                          ? lang === "bn"
                            ? `সেরা ৳${item.topPricePerKg}/কেজি`
                            : `Best ৳${item.topPricePerKg}/kg`
                          : `${item.bidCount} ${t.household.bidsCount}`}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* How It Works */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16"
        >
          <Reveal>
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-ledger-accentInk">
                {lang === "bn" ? "সহজ ও স্বচ্ছ" : "Simple & transparent"}
              </p>
              <h2
                id="how-heading"
                className="mt-1 text-2xl font-extrabold tracking-tight text-ledger-ink sm:text-3xl"
              >
                {t.welcome.howItWorksTitle}
              </h2>
              <p className="mt-2 text-sm text-ledger-secondary">
                {lang === "bn"
                  ? "বাসার দরজা থেকে ওজন ও পেমেন্ট—চারটি সহজ ধাপে।"
                  : "From doorstep sorting to verified payout in four clear steps."}
              </p>
            </div>
          </Reveal>

          <HowItWorks />
        </section>

        {/* Two Audience Cards */}
        <section
          id="get-started"
          aria-labelledby="audience-heading"
          className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14"
        >
          <Reveal>
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-wider text-ledger-accentInk">
                Choose your role
              </p>
              <h2
                id="audience-heading"
                className="mt-1 text-2xl font-extrabold tracking-tight text-ledger-ink sm:text-3xl"
              >
                Built for both sides of the scale
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Reveal delayMs={40}>
              <Link
                href="/register?role=HOUSEHOLD"
                className="group flex h-full flex-col justify-between rounded-3xl border border-ledger-border bg-ledger-surface p-6 shadow-soft transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-ledger-forest/40 hover:shadow-elevated focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus sm:p-7"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ledger-forest/10 text-ledger-accentInk">
                      <Home size={22} aria-hidden="true" />
                    </span>
                    <span className="rounded-full border border-ledger-border bg-ledger-recessed px-3 py-1 text-[11px] font-semibold text-ledger-secondary">
                      For sellers
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold tracking-tight text-ledger-ink">
                    I&apos;m a household
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ledger-secondary">
                    Turn sorted bottles, cartons, metal, and old electronics into fair cash or mobile money without haggling at the gate.
                  </p>
                  <ul className="mt-4 space-y-2 text-xs font-medium text-ledger-secondary">
                    <li className="flex items-center gap-2">
                      <CheckCircle2
                        size={15}
                        className="shrink-0 text-ledger-accentInk"
                        aria-hidden="true"
                      />
                      <span>Compare competing ৳/kg offers before pickup</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2
                        size={15}
                        className="shrink-0 text-ledger-accentInk"
                        aria-hidden="true"
                      />
                      <span>4-digit OTP handover confirms verified weight &amp; pay</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex items-center gap-2 text-sm font-bold text-ledger-accentInk">
                  <span>Start selling recyclables</span>
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-150 group-hover:translate-x-1"
                  />
                </div>
              </Link>
            </Reveal>

            <Reveal delayMs={110}>
              <Link
                href="/register?role=RECYCLER"
                className="group flex h-full flex-col justify-between rounded-3xl border border-ledger-glassBorder bg-hero-gradient p-6 text-white shadow-elevated transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-glow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus sm:p-7"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-white">
                      <Recycle size={22} aria-hidden="true" />
                    </span>
                    <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90">
                      For buyers
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold tracking-tight text-white">
                    I&apos;m a recycler
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/85">
                    Discover sorted scrap lots inside your Dhaka service radius, place transparent bids, and plan efficient routes.
                  </p>
                  <ul className="mt-4 space-y-2 text-xs font-medium text-white/90">
                    <li className="flex items-center gap-2">
                      <CheckCircle2
                        size={15}
                        className="shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span>Verified NID badge builds instant household trust</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2
                        size={15}
                        className="shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span>Set custom 5–50 km pickup radius around your shop</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex items-center gap-2 text-sm font-bold text-white">
                  <span>Join as verified recycler</span>
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-150 group-hover:translate-x-1"
                  />
                </div>
              </Link>
            </Reveal>
          </div>
        </section>

        {/* Trust / Benefits Strip */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="grid grid-cols-1 gap-4 rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger sm:grid-cols-3 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ledger-recessed text-ledger-accentInk">
                  <ShieldCheck size={19} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-ledger-ink">
                    NID-screened buyers
                  </h3>
                  <p className="mt-0.5 text-xs text-ledger-secondary">
                    Every recycler submits their National ID before bidding on household lots.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ledger-recessed text-ledger-accentInk">
                  <KeyRound size={19} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-ledger-ink">
                    4-digit pickup OTP
                  </h3>
                  <p className="mt-0.5 text-xs text-ledger-secondary">
                    Handovers close only when both seller and collector confirm with the OTP.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ledger-recessed text-ledger-accentInk">
                  <Wallet size={19} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-ledger-ink">
                    Cash, bKash &amp; Nagad
                  </h3>
                  <p className="mt-0.5 text-xs text-ledger-secondary">
                    Clear per-kg ledger math with zero hidden platform surprises.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-ledger-border bg-ledger-surface/60">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom,0px))] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="space-y-1">
            <Brand compact subtitle={t.brand.tagline} />
            <p className="text-xs text-ledger-muted">
              {lang === "bn"
                ? "বাংলাদেশের জন্য হাইপারলোকাল ৳/কেজি রিসাইক্লিং মার্কেটপ্লেস।"
                : "Hyperlocal BDT/kg scrap marketplace for Bangladesh."}
            </p>
          </div>

          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-1 text-xs font-medium text-ledger-secondary"
          >
            <Link
              href="/download"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 transition hover:bg-ledger-recessed hover:text-ledger-ink"
            >
              <Download size={13} aria-hidden="true" />
              <span>{t.nav.downloadApk}</span>
            </Link>
            <button
              type="button"
              onClick={() => setInfoModal("support")}
              className="min-h-[44px] rounded-xl px-3 transition hover:bg-ledger-recessed hover:text-ledger-ink"
            >
              {lang === "bn" ? "সাপোর্ট" : "Support"}
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("terms")}
              className="min-h-[44px] rounded-xl px-3 transition hover:bg-ledger-recessed hover:text-ledger-ink"
            >
              {lang === "bn" ? "শর্তাবলি" : "Terms"}
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("privacy")}
              className="min-h-[44px] rounded-xl px-3 transition hover:bg-ledger-recessed hover:text-ledger-ink"
            >
              {lang === "bn" ? "গোপনীয়তা" : "Privacy"}
            </button>
          </nav>
        </div>
      </footer>

      <BottomSheet
        open={infoModal !== null}
        onClose={() => setInfoModal(null)}
        title={
          infoModal === "support"
            ? "ReValue Support"
            : infoModal === "terms"
              ? "Terms of Use"
              : "Privacy Notice"
        }
      >
        <div className="space-y-3 text-xs leading-relaxed text-ledger-secondary">
          {infoModal === "support" ? (
            <>
              <p>
                Need help with a pickup, dispute, or NID verification? Reach ReValue Dhaka Support at{" "}
                <span className="font-mono font-semibold text-ledger-ink">
                  support@ecobid.bd
                </span>
                .
              </p>
              <p>
                Support hours: Saturday – Thursday, 9:00 AM – 8:00 PM BST.
              </p>
            </>
          ) : infoModal === "terms" ? (
            <p>
              ReValue connects households with NID-verified recyclers in Bangladesh. All bids are priced in BDT/kg and confirmed at pickup using your 4-digit handover OTP after physical weighing.
            </p>
          ) : (
            <p>
              Your phone number, area, and recycler NID details are used solely to verify accounts, match nearby pickups, and secure handovers. We never sell personal contact information.
            </p>
          )}
        </div>
      </BottomSheet>
      </div>
    </>
  );
}
