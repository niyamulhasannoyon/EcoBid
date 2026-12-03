"use client";

import {
  AlertTriangle,
  FileClock,
  Flag,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Package,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/i18n/language-provider";
import { Brand } from "@/components/site/brand";
import { useTheme } from "@/components/theme/theme-provider";
import { LanguageToggle } from "@/components/ui/language-toggle";
import type { AdminSection, AdminStats } from "@/components/admin/admin-types";

interface NavItem {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  group: "operations" | "moderation" | "config";
  badge?: number;
}

export function AdminShell({
  activeSection,
  onSectionChange,
  stats,
  refreshing,
  lastSyncedAt,
  onRefresh,
  children,
}: {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  stats: AdminStats;
  refreshing: boolean;
  lastSyncedAt: Date | null;
  onRefresh: () => void;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const sectionTitles: Record<AdminSection, string> = {
    overview: t.admin.sections.overview,
    recyclers: t.admin.sections.recyclers,
    posts: t.admin.sections.posts,
    community: t.admin.sections.community,
    reports: t.admin.sections.reports,
    disputes: t.admin.sections.disputes,
    resets: t.admin.sections.resets,
    users: t.admin.sections.users,
    rates: t.admin.sections.rates,
    audit: t.admin.sections.audit,
  };

  const navItems: NavItem[] = [
    {
      id: "overview",
      label: t.admin.sections.overview,
      icon: LayoutDashboard,
      group: "operations",
    },
    {
      id: "recyclers",
      label: t.admin.sections.recyclers,
      icon: ShieldCheck,
      group: "operations",
      badge: stats.pendingRecyclers,
    },
    {
      id: "posts",
      label: t.admin.sections.posts,
      icon: Package,
      group: "operations",
    },
    {
      id: "community",
      label: t.admin.sections.community,
      icon: MessageSquare,
      group: "moderation",
    },
    {
      id: "reports",
      label: t.admin.sections.reports,
      icon: Flag,
      group: "moderation",
      badge: stats.openReports,
    },
    {
      id: "disputes",
      label: t.admin.sections.disputes,
      icon: AlertTriangle,
      group: "moderation",
      badge: stats.openDisputes,
    },
    {
      id: "resets",
      label: t.admin.sections.resets,
      icon: KeyRound,
      group: "moderation",
      badge: stats.pendingResets,
    },
    {
      id: "users",
      label: t.admin.sections.users,
      icon: Users,
      group: "config",
    },
    {
      id: "rates",
      label: t.admin.sections.rates,
      icon: Scale,
      group: "config",
    },
    {
      id: "audit",
      label: t.admin.sections.audit,
      icon: FileClock,
      group: "config",
    },
  ];

  const handleSelectSection = (section: AdminSection) => {
    onSectionChange(section);
    setMobileNavOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const renderNavGroup = (title: string, group: NavItem["group"]) => {
    const items = navItems.filter((item) => item.group === group);
    return (
      <div className="space-y-1">
        <p className="px-3 pb-1 text-xs font-medium text-ledger-muted">
          {title}
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectSection(item.id)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ledger-forest ${
                active
                  ? "bg-ledger-forest text-ledger-forestInk"
                  : "text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon size={17} strokeWidth={active ? 2.1 : 1.75} />
                <span>{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? (
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-ledger-recessed text-ledger-ink"
                  }`}
                >
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-ledger-surface">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-ledger-border px-4">
          <Brand compact href="/admin" />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ledger-muted hover:bg-ledger-recessed hover:text-ledger-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Admin navigation" className="space-y-6 p-3">
          {renderNavGroup(
            lang === "bn" ? "অপারেশনস" : "Operations",
            "operations",
          )}
          {renderNavGroup(
            lang === "bn" ? "মডারেশন" : "Moderation",
            "moderation",
          )}
          {renderNavGroup(
            lang === "bn" ? "সেটিংস" : "Settings",
            "config",
          )}
        </nav>
      </div>

      <div className="space-y-2 border-t border-ledger-border p-3">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <span className="text-xs font-medium text-ledger-secondary">
            {t.profile.languageLabel}
          </span>
          <LanguageToggle />
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            <span>
              {theme === "dark" ? t.common.lightMode : t.common.darkMode}
            </span>
          </span>
        </button>

        <div className="rounded-xl bg-ledger-recessed px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-ledger-ink">
            {user?.fullName ?? t.roles.ADMIN}
          </p>
          <p className="truncate font-mono text-[11px] text-ledger-muted">
            {user?.email ?? user?.phone}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-ledger-crimson transition hover:bg-ledger-recessed"
        >
          <LogOut size={15} />
          <span>{t.common.signOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas text-ledger-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ledger-border bg-ledger-surface lg:block">
        {sidebarContent}
      </aside>

      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-ledger-border bg-ledger-surface transition-transform duration-200 lg:hidden ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      <div className="flex min-h-[100dvh] flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-ledger-border bg-ledger-canvas px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-ink hover:bg-ledger-recessed lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <h1 className="truncate text-base font-bold tracking-tight text-ledger-ink sm:text-lg">
              {sectionTitles[activeSection]}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {lastSyncedAt ? (
              <span className="hidden font-mono text-[11px] tabular-nums text-ledger-muted md:inline">
                {lang === "bn" ? "সিঙ্কড" : "Synced"}{" "}
                {lastSyncedAt.toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-BD", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            ) : null}
            <LanguageToggle />
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-recessed disabled:opacity-60"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <div key={activeSection} className="eco-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
