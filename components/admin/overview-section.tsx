"use client";

import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import type {
  AdminSection,
  AdminStats,
  CategoryBreakdownItem,
  RecentCollectionItem,
} from "@/components/admin/admin-types";

export function OverviewSection({
  stats,
  categoryBreakdown,
  recentCollections,
  loading,
  onNavigate,
}: {
  stats: AdminStats;
  categoryBreakdown: CategoryBreakdownItem[];
  recentCollections: RecentCollectionItem[];
  loading: boolean;
  onNavigate: (section: AdminSection) => void;
}) {
  const { lang, t } = useLanguage();
  const maxCategoryPosts = Math.max(
    1,
    ...categoryBreakdown.map((item) => item.postCount),
  );

  const attentionItems = [
    {
      count: stats.openReports,
      label: t.admin.overview.pendingReports,
      section: "reports" as AdminSection,
    },
    {
      count: stats.pendingCollectors,
      label: t.admin.overview.pendingCollectors,
      section: "collectors" as AdminSection,
    },
    {
      count: stats.pendingHubIntake,
      label: t.admin.overview.pendingHubIntakes,
      section: "hubs" as AdminSection,
    },
    {
      count: stats.pendingRedemptions,
      label: t.admin.overview.pendingRedemptions,
      section: "rewards" as AdminSection,
    },
    {
      count: stats.openDisputes,
      label: t.admin.overview.openDisputes,
      section: "disputes" as AdminSection,
    },
    {
      count: stats.pendingResets,
      label: t.admin.overview.pendingResets,
      section: "resets" as AdminSection,
    },
  ].filter((item) => item.count > 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-ledger-recessed p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="h-72 rounded-xl bg-ledger-recessed p-5 lg:col-span-2" />
          <div className="h-72 rounded-xl bg-ledger-recessed p-5 lg:col-span-3" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl bg-ledger-recessed p-5">
          <p className="text-xs text-ledger-secondary">
            {t.admin.overview.bulkRevenueBdt}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ledger-forest">
            ৳{stats.totalBulkRevenueBdt.toLocaleString("en-BD")}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-ledger-muted">
            {stats.totalBulkSalesKg} kg ({stats.totalBulkSalesCount} batches)
          </p>
        </div>

        <div className="rounded-xl bg-ledger-recessed p-5">
          <p className="text-xs text-ledger-secondary">
            {t.admin.overview.hubStockKg}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            {stats.totalHubStockKg.toLocaleString("en-BD")} {t.common.kg}
          </p>
          <p className="mt-1 text-xs text-ledger-muted">
            {stats.pendingHubIntake} {t.admin.overview.pendingHubIntakes}
          </p>
        </div>

        <div className="rounded-xl bg-ledger-recessed p-5">
          <p className="text-xs text-ledger-secondary">
            {lang === "bn" ? "পয়েন্ট ইস্যু বনাম রিডিম" : "Points Issued / Redeemed"}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            {stats.totalPointsIssued.toLocaleString()} /{" "}
            {stats.totalPointsRedeemed.toLocaleString()}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-ledger-muted">
            {stats.pendingRedemptions} {t.admin.overview.pendingRedemptions}
          </p>
        </div>

        <div className="rounded-xl bg-ledger-recessed p-5">
          <p className="text-xs text-ledger-secondary">{t.admin.overview.totalUsers}</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ledger-ink">
            {stats.totalUsers}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-ledger-muted">
            {stats.householdCount} {t.roles.HOUSEHOLD} · {stats.verifiedCollectors}/
            {stats.collectorCount} {t.roles.COLLECTOR}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate("community")}
          className="rounded-xl border border-ledger-border bg-ledger-surface p-4 text-left transition hover:bg-ledger-recessed"
        >
          <p className="text-xs text-ledger-secondary">Community comments</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ledger-ink">
            {stats.totalComments}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ledger-muted">
            {stats.hiddenComments} hidden/deleted
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("community")}
          className="rounded-xl border border-ledger-border bg-ledger-surface p-4 text-left transition hover:bg-ledger-recessed"
        >
          <p className="text-xs text-ledger-secondary">Total likes</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ledger-ink">
            {stats.totalPostLikes + stats.totalCommentLikes}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ledger-muted">
            {stats.totalPostLikes} post · {stats.totalCommentLikes} comment
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("hubs")}
          className="rounded-xl border border-ledger-border bg-ledger-surface p-4 text-left transition hover:bg-ledger-recessed"
        >
          <p className="text-xs text-ledger-secondary">Collected Volume</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ledger-ink">
            {stats.totalVolumeKg} kg
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ledger-muted">
            {stats.completedPickups} completed · {stats.hiddenPosts} hidden
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("users")}
          className="rounded-xl border border-ledger-border bg-ledger-surface p-4 text-left transition hover:bg-ledger-recessed"
        >
          <p className="text-xs text-ledger-secondary">User restrictions</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ledger-ink">
            {stats.suspendedUsers + stats.mutedUsers}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ledger-muted">
            {stats.suspendedUsers} suspended · {stats.mutedUsers} muted
          </p>
        </button>
      </div>

      {attentionItems.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {attentionItems.map((item) => (
            <button
              key={item.section}
              type="button"
              onClick={() => onNavigate(item.section)}
              className="flex items-center justify-between rounded-xl border border-ledger-border bg-ledger-surface p-4 text-left transition hover:bg-ledger-recessed"
            >
              <div>
                <p className="font-mono text-lg font-bold tabular-nums leading-none text-ledger-ink">
                  {item.count}
                </p>
                <p className="mt-1.5 text-xs font-medium text-ledger-secondary">
                  {item.label}
                </p>
              </div>
              <ArrowUpRight size={16} className="text-ledger-muted" />
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ledger-ink">
              Categories
            </h2>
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
                    <span className="font-semibold text-ledger-ink">
                      {meta.shortLabel}
                    </span>
                    <span className="font-mono tabular-nums text-ledger-secondary">
                      {item.postCount} posts · {item.totalWeightKg.toFixed(1)} kg
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-ledger-recessed">
                    <div
                      className="h-full rounded-full bg-ledger-ink transition-all"
                      style={{
                        width: `${Math.max(item.postCount > 0 ? 6 : 0, pct)}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between font-mono text-[11px] tabular-nums text-ledger-muted">
                    <span>{item.completedCount} done</span>
                    <span>৳{Math.round(item.totalAmountBdt).toLocaleString("en-BD")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between border-b border-ledger-border px-5 py-4">
            <h2 className="text-sm font-semibold text-ledger-ink">
              Recent pickups
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("posts")}
              className="text-xs font-semibold text-ledger-forest hover:underline"
            >
              View all
            </button>
          </div>

          {recentCollections.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No completed pickups"
                description="Completed pickups will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-ledger-border bg-ledger-recessed text-xs font-medium text-ledger-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Post
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Parties
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Weight
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Points
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ledger-border">
                  {recentCollections.map((col) => (
                    <tr
                      key={col.id}
                      className="transition hover:bg-ledger-recessed/50"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ledger-ink">
                          {col.postTitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ledger-muted">
                          {WASTE_CATEGORY_META[col.category].shortLabel} · {col.area}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-ledger-ink">{col.sellerName}</p>
                        <p className="text-[11px] text-ledger-muted">
                          → {col.collectorName}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-ledger-ink">
                        {col.hubVerifiedWeightKg ?? col.actualWeightKg} kg
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-ledger-forest">
                        ৳{Math.round(col.totalValueBdt).toLocaleString("en-BD")}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-amber-600 dark:text-amber-400">
                        +{col.householdPointsAwarded} / +{col.collectorPointsAwarded}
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
