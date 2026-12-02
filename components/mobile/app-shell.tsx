"use client";

import { RefreshCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Brand, BrandMark } from "@/components/site/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { triggerHaptic } from "@/lib/native";

export interface MobileTabItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface MobileAppShellProps<T extends string> {
  title?: string;
  subtitle?: string;
  roleBadge?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  headerRight?: ReactNode;
  tabs: MobileTabItem<T>[];
  activeTab: T;
  onTabChange: (tab: T) => void;
  children: ReactNode;
}

export function MobileAppShell<T extends string>({
  title,
  subtitle,
  roleBadge,
  onRefresh,
  refreshing = false,
  headerRight,
  tabs,
  activeTab,
  onTabChange,
  children,
}: MobileAppShellProps<T>) {
  const visibleTabs = tabs.slice(0, 4);

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas md:flex md:items-center md:justify-center md:bg-ledger-recessed md:px-4 md:py-6">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-canvas max-md:rounded-none max-md:border-0 md:h-[min(860px,calc(100dvh-3rem))] md:min-h-0 md:overflow-y-auto md:rounded-3xl md:border md:border-ledger-border md:shadow-elevated">
        {/* Sticky Translucent App Header */}
        <header className="sticky top-0 z-30 border-b border-ledger-border/80 bg-ledger-canvas/90 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
          <div className="flex h-[58px] items-center justify-between gap-2 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              {title ? (
                <>
                  <BrandMark size={30} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="truncate text-[17px] font-extrabold leading-tight tracking-[-0.025em] text-ledger-ink">
                        {title}
                      </h1>
                      {roleBadge ? (
                        <span className="shrink-0 rounded-full border border-ledger-glassBorder bg-ledger-forest/10 px-2 py-0.5 text-[10px] font-bold text-ledger-accentInk">
                          {roleBadge}
                        </span>
                      ) : null}
                    </div>
                    {subtitle ? (
                      <p className="truncate text-[11px] font-medium text-ledger-muted">
                        {subtitle}
                      </p>
                    ) : null}
                  </div>
                </>
              ) : (
                <Brand compact href="#" />
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {headerRight}
              {onRefresh ? (
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic("light");
                    onRefresh();
                  }}
                  disabled={refreshing}
                  aria-label="Refresh"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-secondary transition hover:border-ledger-forest/30 hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={
                      refreshing ? "animate-spin text-ledger-accentInk" : ""
                    }
                  />
                </button>
              ) : null}
              <ThemeToggle className="!h-10 !w-10" />
            </div>
          </div>
        </header>

        {/* Scrollable App Content */}
        <main className="flex-1 px-4 pt-4 pb-6">
          <div key={activeTab} className="eco-fade-in">
            {children}
          </div>
        </main>

        {/* Native Bottom Tab Bar */}
        <nav
          aria-label="Primary navigation"
          className="sticky bottom-0 z-30 w-full border-t border-ledger-border/80 bg-ledger-surface/95 pb-[env(safe-area-inset-bottom,0px)] shadow-soft backdrop-blur-md"
        >
          <div className="grid h-[66px] grid-flow-col auto-cols-fr px-1.5">
            {visibleTabs.map(({ id, label, icon: Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (!active) {
                      void triggerHaptic("light");
                    }
                    onTabChange(id);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl px-1 transition-[transform,color] duration-150 active:scale-95 ${
                    active
                      ? "text-ledger-accentInk"
                      : "text-ledger-muted hover:text-ledger-ink"
                  }`}
                >
                  <span
                    className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-[background-color,transform] duration-200 ${
                      active
                        ? "bg-ledger-forest/12 scale-100"
                        : "bg-transparent scale-95"
                    }`}
                  >
                    <Icon size={19} strokeWidth={active ? 2.3 : 1.8} />
                    {typeof badge === "number" && badge > 0 ? (
                      <span className="absolute -top-0.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-crimson px-1 font-mono text-[10px] font-bold tabular-nums text-white shadow-sm">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`text-[11px] leading-none tracking-tight ${
                      active ? "font-bold" : "font-medium"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
