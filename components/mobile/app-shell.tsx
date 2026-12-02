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
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-canvas max-md:rounded-none max-md:border-0 md:h-[min(844px,calc(100dvh-3rem))] md:min-h-0 md:overflow-y-auto md:rounded-2xl md:border md:border-ledger-border">
        <header className="sticky top-0 z-30 border-b border-ledger-border bg-ledger-canvas pt-[env(safe-area-inset-top,0px)]">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <div className="flex min-w-0 items-center">
              {title ? (
                <h1 className="truncate text-[17px] font-bold tracking-tight text-ledger-ink">
                  {title}
                </h1>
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
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-ledger-secondary transition active:scale-[0.98] hover:bg-ledger-recessed hover:text-ledger-ink disabled:opacity-50"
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

        <main className="flex-1 px-4 pt-5 pb-6">
          <div key={activeTab} className="eco-fade-in">
            {children}
          </div>
        </main>

        <nav
          aria-label="Primary navigation"
          className="sticky bottom-0 z-30 w-full border-t border-ledger-border bg-ledger-canvas pb-[env(safe-area-inset-bottom,0px)]"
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
                    className={`absolute top-0 h-[2px] w-7 rounded-full bg-ledger-forest transition-transform duration-150 ease-out ${
                      active ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                  <span className="relative">
                    <Icon size={20} strokeWidth={active ? 2.2 : 1.75} />
                    {typeof badge === "number" && badge > 0 ? (
                      <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-ink px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-canvas">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`text-[11px] leading-none ${
                      active ? "font-semibold" : "font-medium"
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
