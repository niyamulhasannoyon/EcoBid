"use client";

import {
  ArrowLeft,
  Compass,
  Download,
  Home,
  LayoutDashboard,
  LogIn,
  Recycle,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/i18n/language-provider";
import {
  GradientBlob,
  TabVisibilityWatcher,
} from "@/components/marketing/gradient-blob";
import { Brand } from "@/components/site/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getDashboardPathForRole } from "@/lib/geo";

export function NotFoundView() {
  const { user, loading } = useAuth();
  const { lang, t } = useLanguage();
  const router = useRouter();

  const homeHref = user ? getDashboardPathForRole(user.role) : "/";
  const homeLabel = user
    ? lang === "bn"
      ? "ড্যাশবোর্ডে ফিরুন"
      : "Back to dashboard"
    : t.notFound.goHome;

  function handleGoBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(homeHref);
  }

  const quickLinks = user
    ? [
        {
          href: homeHref,
          label: lang === "bn" ? "ড্যাশবোর্ড" : "Dashboard",
          description:
            lang === "bn"
              ? "আপনার ReValue ওয়ার্কস্পেস খুলুন"
              : "Open your active ReValue workspace",
          icon: LayoutDashboard,
        },
        {
          href: "/download",
          label: t.nav.downloadApk,
          description:
            lang === "bn"
              ? "সর্বশেষ ভেরিফায়েড ReValue APK নিন"
              : "Get the latest verified ReValue APK",
          icon: Download,
        },
      ]
    : [
        {
          href: "/",
          label: t.welcome.liveRatesTitle,
          description:
            lang === "bn"
              ? "আজকের কেজি প্রতি বাজার দর দেখুন"
              : "View today's BDT/kg recyclable rates",
          icon: Recycle,
        },
        {
          href: "/login",
          label: t.common.signIn,
          description:
            lang === "bn"
              ? "বাসাবাড়ি বা রিসাইক্লার অ্যাকাউন্টে ঢুকুন"
              : "Access your household or recycler account",
          icon: LogIn,
        },
        {
          href: "/register",
          label: t.common.createAccount,
          description:
            lang === "bn"
              ? "বাসাবাড়ি বা রিসাইক্লার হিসেবে যোগ দিন"
              : "Join ReValue as a household or recycler",
          icon: UserPlus,
        },
        {
          href: "/download",
          label: t.nav.downloadApk,
          description:
            lang === "bn"
              ? "সর্বশেষ ReValue APK ডাউনলোড করুন"
              : "Download the latest ReValue APK",
          icon: Download,
        },
      ];

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-ledger-canvas text-ledger-ink">
      <TabVisibilityWatcher />
      <GradientBlob variant="subtle" />

      <header className="sticky top-0 z-30 border-b border-ledger-border/80 bg-ledger-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:px-8">
          <Brand href={homeHref} />
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
            <Link
              href={homeHref}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3.5 text-sm font-semibold text-ledger-ink shadow-ledger transition hover:border-ledger-forest/30 hover:bg-ledger-recessed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              {user ? (
                <LayoutDashboard size={15} aria-hidden="true" />
              ) : (
                <Home size={15} aria-hidden="true" />
              )}
              <span>
                {user
                  ? lang === "bn"
                    ? "ড্যাশবোর্ড"
                    : "Dashboard"
                  : lang === "bn"
                    ? "হোম"
                    : "Home"}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8">
        <Card
          variant="elevated"
          className="eco-fade-up w-full rounded-3xl p-6 sm:p-10"
        >
          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex items-center gap-2 rounded-full border border-ledger-glassBorder bg-ledger-recessed px-3.5 py-1.5 font-mono text-xs font-semibold text-ledger-accentInk">
              <span
                className="inline-block h-2 w-2 rounded-full bg-ledger-ochre"
                aria-hidden="true"
              />
              <span>ERR 404 · {t.notFound.title.toUpperCase()}</span>
            </div>

            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-ledger-glassBorder bg-ledger-recessed text-ledger-accentInk shadow-ledger">
              <Compass size={28} strokeWidth={1.8} aria-hidden="true" />
            </div>
          </div>

          <div className="mt-6">
            <p
              aria-hidden="true"
              className="eco-hero-gradient-text font-mono text-6xl font-bold leading-none tracking-tight sm:text-7xl"
            >
              404
            </p>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ledger-ink sm:text-3xl">
              {t.notFound.title}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-ledger-secondary sm:text-base">
              {t.notFound.description}
            </p>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href={homeHref}
              className="eco-btn-shimmer inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-ledger-forest bg-ledger-forest px-5 text-sm font-semibold text-ledger-forestInk shadow-soft transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-ledger-forestHover hover:shadow-glow active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              {user ? (
                <LayoutDashboard size={17} aria-hidden="true" />
              ) : (
                <Home size={17} aria-hidden="true" />
              )}
              <span>{loading ? t.notFound.goHome : homeLabel}</span>
            </Link>

            <Button
              variant="secondary"
              onClick={handleGoBack}
              className="sm:w-auto"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>{t.notFound.goBack}</span>
            </Button>
          </div>

          <div className="mt-8 border-t border-ledger-border pt-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-ledger-muted">
              {lang === "bn" ? "দ্রুত লিংক" : "Quick destinations"}
            </p>
            <nav
              aria-label="Helpful ReValue links"
              className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {quickLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex min-h-[44px] items-start gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/60 p-3.5 transition-[border-color,background-color,transform] duration-150 hover:border-ledger-forest/35 hover:bg-ledger-recessed active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-accentInk transition-colors group-hover:border-ledger-forest/30">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ledger-ink">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-ledger-secondary">
                        {item.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </Card>
      </main>
    </div>
  );
}
