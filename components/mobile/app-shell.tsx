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
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-[#09090B] md:border-x md:border-[#27272A]">
      <header className="sticky top-0 z-30 border-b border-[#27272A] bg-[#09090B] pt-[env(safe-area-inset-top,0px)]">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {title ? (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-base font-semibold text-[#FAFAFA]">
                    {title}
                  </h1>
                  {roleBadge ? (
                    <span className="shrink-0 rounded-md border border-[#27272A] bg-[#121215] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                      {roleBadge}
                    </span>
                  ) : null}
                </div>
                {subtitle ? (
                  <p className="truncate text-[11px] text-[#A1A1AA]">{subtitle}</p>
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
                className="flex h-12 w-12 items-center justify-center rounded-xl text-[#A1A1AA] transition active:scale-[0.98] hover:bg-[#121215] hover:text-[#FAFAFA] disabled:opacity-50"
              >
                <RefreshCw
                  size={18}
                  className={refreshing ? "animate-spin text-[#10B981]" : ""}
                />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </main>

      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-[#27272A] bg-[#09090B] pb-[env(safe-area-inset-bottom,0px)]"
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
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 px-1 transition active:scale-[0.98] ${
                  active ? "text-[#10B981]" : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                <span className="relative">
                  <Icon size={20} strokeWidth={active ? 2.25 : 1.75} />
                  {typeof badge === "number" && badge > 0 ? (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#10B981] px-1 font-mono text-[10px] font-semibold tabular-nums text-[#09090B]">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  ) : null}
                </span>
                <span className="text-[11px] font-medium leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
