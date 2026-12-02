"use client";

import { RefreshCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "@/components/site/brand";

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
    <div className="min-h-[100dvh] bg-ledger-surface md:flex md:items-center md:justify-center md:bg-[#F1F3F2] md:px-4 md:py-6">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-surface max-md:rounded-none max-md:border-0 max-md:shadow-none md:h-[min(844px,calc(100dvh-3rem))] md:min-h-0 md:overflow-y-auto md:rounded-[28px] md:border md:border-black/[0.06] md:shadow-[0_20px_60px_-20px_rgba(15,23,42,0.12)]">
        <header className="sticky top-0 z-30 border-b border-ledger-border bg-ledger-surface/95 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              {title ? (
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate text-base font-bold tracking-tight text-ledger-ink">
                      {title}
                    </h1>
                    {roleBadge ? (
                      <span className="shrink-0 rounded-md border border-ledger-border bg-ledger-recessed px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ledger-secondary">
                        {roleBadge}
                      </span>
                    ) : null}
                  </div>
                  {subtitle ? (
                    <p className="truncate text-[11px] text-ledger-muted">
                      {subtitle}
                    </p>
                  ) : null}
                </div>
              ) : (
                <Brand compact href="#" />
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {headerRight}
              {onRefresh ? (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={refreshing}
                  aria-label="Refresh"
                  className="flex h-12 w-12 items-center justify-center rounded-xl text-ledger-secondary transition active:scale-[0.98] hover:bg-ledger-recessed hover:text-ledger-ink disabled:opacity-50"
                >
                  <RefreshCw
                    size={18}
                    className={refreshing ? "animate-spin text-ledger-forest" : ""}
                  />
                </button>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pt-4 pb-5">
          <div key={activeTab} className="eco-fade-in">
            {children}
          </div>
        </main>

        <nav
          aria-label="Primary navigation"
          className="sticky bottom-0 z-30 w-full border-t border-ledger-border bg-ledger-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-sm"
        >
          <div className="grid h-16 grid-flow-col auto-cols-fr">
            {visibleTabs.map(({ id, label, icon: Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 px-1 transition-[transform,color] duration-150 active:scale-95 ${
                    active
                      ? "text-ledger-forest"
                      : "text-ledger-muted hover:text-ledger-ink"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-[2.5px] w-8 rounded-full bg-ledger-forest transition-transform duration-200 ease-out ${
                      active ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                  <span
                    className={`relative transition-transform duration-150 ${
                      active ? "scale-105" : "scale-100"
                    }`}
                  >
                    <Icon size={20} strokeWidth={active ? 2.25 : 1.75} />
                    {typeof badge === "number" && badge > 0 ? (
                      <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-ochre px-1 font-mono text-[10px] font-bold tabular-nums text-[#FAF9F6]">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`text-[11px] leading-none ${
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
