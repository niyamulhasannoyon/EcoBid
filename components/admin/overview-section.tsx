"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  KeyRound,
  PackageCheck,
  Scale,
  ShieldAlert,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PAYMENT_METHOD_LABELS, WASTE_CATEGORY_META } from "@/lib/constants";
import type {
  AdminSection,
  AdminStats,
  CategoryBreakdownItem,
  RecentTransactionItem,
} from "@/components/admin/admin-types";

export function OverviewSection({
  stats,
  categoryBreakdown,
  recentTransactions,
  loading,
  onNavigate,
}: {
  stats: AdminStats;
  categoryBreakdown: CategoryBreakdownItem[];
  recentTransactions: RecentTransactionItem[];
  loading: boolean;
  onNavigate: (section: AdminSection) => void;
}) {
  const maxCategoryPosts = Math.max(
    1,
    ...categoryBreakdown.map((item) => item.postCount),
  );

  const attentionItems = [
    {
      count: stats.pendingRecyclers,
      label: "Recycler NID verifications pending",
      section: "recyclers" as AdminSection,
      icon: ShieldAlert,
      tone: "ochre",
    },
    {
      count: stats.openDisputes,
      label: "Open transaction disputes",
      section: "disputes" as AdminSection,
      icon: AlertTriangle,
      tone: "crimson",
    },
    {
      count: stats.pendingResets,
      label: "Password reset requests waiting",
      section: "resets" as AdminSection,
      icon: KeyRound,
      tone: "ochre",
    },
  ].filter((item) => item.count > 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-28 animate-pulse p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Card className="h-80 animate-pulse p-5 lg:col-span-2" />
          <Card className="h-80 animate-pulse p-5 lg:col-span-3" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
              Total GMV
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ledger-forest/10 text-ledger-forest">
              <Banknote size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            ৳{stats.totalGmvBdt.toLocaleString("en-BD")}
          </p>
          <p className="mt-1 text-xs text-ledger-secondary">
            Across {stats.completedPickups} completed pickups
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
              Recycled Volume
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ledger-forest/10 text-ledger-forest">
              <Scale size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            {stats.totalVolumeKg.toLocaleString("en-BD")} kg
          </p>
          <p className="mt-1 text-xs text-ledger-secondary">
            Verified pickup weight collected
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
              Marketplace Posts
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ledger-ochre/10 text-ledger-ochre">
              <PackageCheck size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            {stats.totalPosts}
          </p>
          <p className="mt-1 text-xs text-ledger-secondary">
            {stats.openPosts} open · {stats.activePickups} in progress
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
              Platform Users
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ledger-forest/10 text-ledger-forest">
              <Users size={16} />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            {stats.totalUsers}
          </p>
          <p className="mt-1 text-xs text-ledger-secondary">
            {stats.householdCount} households · {stats.verifiedRecyclers}/
            {stats.recyclerCount} verified recyclers
          </p>
        </Card>
      </div>

      {/* Attention Queue */}
      {attentionItems.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {attentionItems.map((item) => {
            const Icon = item.icon;
            const isCrimson = item.tone === "crimson";
            return (
              <button
                key={item.section}
                type="button"
                onClick={() => onNavigate(item.section)}
                className={`flex items-center justify-between rounded-xl border p-4 text-left transition hover:shadow-sm ${
                  isCrimson
                    ? "border-ledger-crimson/30 bg-ledger-crimson/5 hover:bg-ledger-crimson/10"
                    : "border-ledger-ochre/30 bg-ledger-ochre/5 hover:bg-ledger-ochre/10"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isCrimson
                        ? "bg-ledger-crimson/15 text-ledger-crimson"
                        : "bg-ledger-ochre/15 text-ledger-ochre"
                    }`}
                  >
                    <Icon size={18} />
                  </span>
                  <div>
                    <p
                      className={`font-mono text-lg font-bold tabular-nums leading-none ${
                        isCrimson ? "text-ledger-crimson" : "text-ledger-ochre"
                      }`}
                    >
                      {item.count}
                    </p>
                    <p className="mt-1 text-xs font-medium text-ledger-ink">
                      {item.label}
                    </p>
                  </div>
                </div>
                <ArrowUpRight size={16} className="text-ledger-muted" />
              </button>
            );
          })}
        </div>
      ) : (
        <Card className="flex items-center gap-3 border-ledger-forest/25 bg-ledger-forest/5 p-4">
          <BadgeCheck size={18} className="shrink-0 text-ledger-forest" />
          <p className="text-xs font-medium text-ledger-ink">
            All moderation queues are clear. No pending verifications, open
            disputes, or reset requests.
          </p>
        </Card>
      )}

      {/* Breakdown & Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ledger-ink">
                Category Volume
              </h2>
              <p className="text-xs text-ledger-muted">
                Listings & recycled weight by material
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("rates")}
              className="text-xs font-semibold text-ledger-forest hover:underline"
            >
              Edit rates
            </button>
          </div>

          <div className="space-y-4">
            {categoryBreakdown.map((item) => {
              const meta = WASTE_CATEGORY_META[item.category];
              const pct = Math.round((item.postCount / maxCategoryPosts) * 100);
              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-ledger-ink">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.swatchColor }}
                      />
                      {meta.shortLabel}
                    </span>
                    <span className="font-mono tabular-nums text-ledger-secondary">
                      {item.postCount} posts · {item.totalWeightKg.toFixed(1)} kg
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-ledger-recessed">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(item.postCount > 0 ? 6 : 0, pct)}%`,
                        backgroundColor: meta.swatchColor,
                      }}
                    />
                  </div>
                  <div className="flex justify-between font-mono text-[10px] tabular-nums text-ledger-muted">
                    <span>{item.completedCount} completed</span>
                    <span>৳{Math.round(item.totalAmountBdt).toLocaleString("en-BD")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between border-b border-ledger-border px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-ledger-ink">
                Recent Completed Pickups
              </h2>
              <p className="text-xs text-ledger-muted">
                Latest verified transactions across the platform
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("posts")}
              className="text-xs font-semibold text-ledger-forest hover:underline"
            >
              View all posts
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                variant="ledger"
                title="No completed pickups yet"
                description="Verified pickup transactions will appear here once recyclers complete handovers."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-ledger-border bg-ledger-recessed/70 font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Listing
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Parties
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold text-right">
                      Weight
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold text-right">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Method
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ledger-border">
                  {recentTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="transition hover:bg-ledger-recessed/40"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ledger-ink">
                          {tx.postTitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ledger-muted">
                          {WASTE_CATEGORY_META[tx.category].shortLabel} · {tx.area}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-ledger-ink">{tx.sellerName}</p>
                        <p className="text-[11px] text-ledger-muted">
                          → {tx.recyclerName}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-ledger-ink">
                        {tx.actualWeightKg} kg
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-ledger-forest">
                        ৳{Math.round(tx.totalAmountBdt).toLocaleString("en-BD")}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
