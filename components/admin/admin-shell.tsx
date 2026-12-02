"use client";

import {
  AlertTriangle,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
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
import { Brand } from "@/components/site/brand";
import { useTheme } from "@/components/theme/theme-provider";
import type { AdminSection, AdminStats } from "@/components/admin/admin-types";

interface NavItem {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  group: "operations" | "moderation" | "config";
  badge?: number;
  badgeTone?: "ochre" | "crimson";
}

const SECTION_TITLES: Record<
  AdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: "Operations Overview",
    subtitle: "Platform volume, pickup activity, and live queue health",
  },
  recyclers: {
    title: "Recycler Verification",
    subtitle: "Review business profiles, NID documents, and service coverage",
  },
  posts: {
    title: "Waste Posts & Pickups",
    subtitle: "Monitor marketplace listings, accepted bids, and completions",
  },
  disputes: {
    title: "Dispute Resolution",
    subtitle: "Investigate and resolve buyer-seller transaction issues",
  },
  resets: {
    title: "Password Reset Queue",
    subtitle: "Track and handle user account recovery requests",
  },
  users: {
    title: "User Directory",
    subtitle: "Search households, recyclers, and platform administrators",
  },
  rates: {
    title: "Market Rate Controls",
    subtitle: "Configure reference BDT/kg price bands by waste category",
  },
};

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
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems: NavItem[] = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutDashboard,
      group: "operations",
    },
    {
      id: "recyclers",
      label: "Recyclers",
      icon: ShieldCheck,
      group: "operations",
      badge: stats.pendingRecyclers,
      badgeTone: "ochre",
    },
    {
      id: "posts",
      label: "Posts & Pickups",
      icon: Package,
      group: "operations",
    },
    {
      id: "disputes",
      label: "Disputes",
      icon: AlertTriangle,
      group: "moderation",
      badge: stats.openDisputes,
      badgeTone: "crimson",
    },
    {
      id: "resets",
      label: "Password Resets",
      icon: KeyRound,
      group: "moderation",
      badge: stats.pendingResets,
      badgeTone: "ochre",
    },
    {
      id: "users",
      label: "Users",
      icon: Users,
      group: "config",
    },
    {
      id: "rates",
      label: "Market Rates",
      icon: Scale,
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

  const renderNavGroup = (
    title: string,
    group: NavItem["group"],
  ) => {
    const items = navItems.filter((item) => item.group === group);
    return (
      <div className="space-y-1">
        <p className="px-3 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ledger-muted">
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
                  ? "bg-ledger-forest text-ledger-forestInk shadow-sm"
                  : "text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                <span>{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? (
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : item.badgeTone === "crimson"
                        ? "bg-ledger-crimson/15 text-ledger-crimson"
                        : "bg-ledger-ochre/15 text-ledger-ochre"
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
          <div className="flex items-center gap-2">
            <Brand compact href="/admin" />
            <span className="rounded-md border border-ledger-forest/30 bg-ledger-forest/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-ledger-forest">
              Admin
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ledger-muted hover:bg-ledger-recessed hover:text-ledger-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav
          aria-label="Admin navigation"
          className="space-y-5 p-3"
        >
          {renderNavGroup("Operations", "operations")}
          {renderNavGroup("Moderation", "moderation")}
          {renderNavGroup("Directory & Config", "config")}
        </nav>
      </div>

      <div className="space-y-2 border-t border-ledger-border p-3">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
          </span>
          <span className="font-mono text-[10px] uppercase text-ledger-muted">
            {theme}
          </span>
        </button>

        <div className="rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-ledger-ink">
            {user?.fullName ?? "Platform Admin"}
          </p>
          <p className="truncate font-mono text-[11px] text-ledger-muted">
            {user?.email ?? user?.phone}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-ledger-crimson transition hover:bg-ledger-crimson/10"
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  const meta = SECTION_TITLES[activeSection];

  return (
    <div className="min-h-[100dvh] bg-ledger-recessed text-ledger-ink">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ledger-border bg-ledger-surface lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-ledger-border bg-ledger-surface transition-transform duration-200 lg:hidden ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-[100dvh] flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-ledger-border bg-ledger-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-ink hover:bg-ledger-recessed lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-ledger-ink sm:text-lg">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-ledger-muted sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {lastSyncedAt ? (
              <span className="hidden font-mono text-[11px] tabular-nums text-ledger-muted md:inline">
                Synced{" "}
                {lastSyncedAt.toLocaleTimeString("en-BD", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            ) : null}
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink shadow-ledger transition hover:bg-ledger-recessed disabled:opacity-60"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Refresh</span>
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
