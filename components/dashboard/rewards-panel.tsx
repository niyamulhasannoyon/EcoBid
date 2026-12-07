"use client";

import {
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Gift,
  History,
  Wallet,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ListingCardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/community-config";
import { formatNumber } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import {
  computeNextRewardProgress,
  formatDeduplicatedValue,
  getBenefitCardState,
} from "@/lib/rewards-view";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type {
  BenefitType,
  PointTransactionItem,
  RedemptionStatus,
  RewardBenefitItem,
  RewardRedemptionItem,
} from "@/types/rewards";

interface RewardsSummaryResponse {
  rewardPoints: number;
  lifetimePointsEarned: number;
  benefits: RewardBenefitItem[];
  redemptions: RewardRedemptionItem[];
  transactions: PointTransactionItem[];
}

function requiresPayoutAccount(type: BenefitType): boolean {
  return (
    type === "CASH_BKASH" ||
    type === "CASH_NAGAD" ||
    type === "MOBILE_RECHARGE"
  );
}

function getRedemptionBadgeStyle(status: RedemptionStatus): string {
  switch (status) {
    case "FULFILLED":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    case "APPROVED":
      return "bg-sky-500/15 text-sky-700 dark:text-sky-300";
    case "REJECTED":
      return "bg-red-500/15 text-red-700 dark:text-red-300";
    default:
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
}

export function RewardsPanel({
  onBalanceChange,
}: {
  onBalanceChange?: (nextPoints: number) => void;
}) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<RewardsSummaryResponse | null>(null);
  const [subTab, setSubTab] = useState<"catalog" | "history" | "ledger">(
    "catalog",
  );
  const [selectedBenefit, setSelectedBenefit] =
    useState<RewardBenefitItem | null>(null);
  const [payoutAccount, setPayoutAccount] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const loadSummary = useCallback(async () => {
    const { response, result } = await apiFetch<RewardsSummaryResponse>(
      "/api/rewards/summary",
    );
    if (response.ok && result.success && result.data) {
      setData(result.data);
      onBalanceChange?.(result.data.rewardPoints);
    }
    setLoading(false);
  }, [onBalanceChange]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useRealtimeEvents((event) => {
    if (event.type === "rewards:updated") {
      void loadSummary();
    }
  }, true);

  const nextProgress = useMemo(() => {
    if (!data) return null;
    return computeNextRewardProgress(
      data.rewardPoints,
      data.benefits.map((b) => ({
        id: b.id,
        title: lang === "bn" ? b.titleBn : b.titleEn,
        pointsRequired: b.pointsRequired,
        isActive: b.isActive,
        stock: b.stock,
      })),
    );
  }, [data, lang]);

  const handleConfirmRedeem = async () => {
    if (!selectedBenefit) return;
    setRedeeming(true);
    void triggerHaptic("medium");

    const { response, result } = await apiFetch<{
      redemption: RewardRedemptionItem;
      rewardPoints: number;
    }>("/api/rewards/redeem", {
      method: "POST",
      body: JSON.stringify({
        benefitId: selectedBenefit.id,
        payoutAccount: requiresPayoutAccount(selectedBenefit.benefitType)
          ? payoutAccount
          : undefined,
      }),
    });

    setRedeeming(false);

    if (!response.ok || !result.success || !result.data) {
      showToast({
        title: result.error?.message ?? "Unable to redeem benefit",
        tone: "danger",
      });
      return;
    }

    showToast({
      title: t.rewards.redemptionSuccess,
      tone: "success",
    });
    setSelectedBenefit(null);
    setPayoutAccount("");
    void loadSummary();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <ListingCardSkeleton />
        <ListingCardSkeleton />
      </div>
    );
  }

  const points = data?.rewardPoints ?? 0;

  return (
    <div className="space-y-4">
      {/* Points Balance Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-ledger-forest/20 bg-gradient-to-br from-ledger-forest to-emerald-900 p-5 text-white shadow-ledger">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/90">
              {t.rewards.balanceTitle}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-extrabold tracking-tight tabular-nums">
                {formatNumber(points, lang)}
              </span>
              <span className="text-sm font-semibold text-emerald-200">
                {t.rewards.pointsUnit}
              </span>
            </div>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <Award size={24} className="text-amber-300" />
          </div>
        </div>

        {/* Next unlockable benefit progress bar */}
        {nextProgress ? (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
              <span className="min-w-0 truncate text-emerald-100">
                {nextProgress.isUnlocked
                  ? t.rewards.allUnlocked
                  : `${t.rewards.nextPrefix} ${nextProgress.targetTitle}`}
              </span>
              <span className="shrink-0 font-mono text-amber-200 tabular-nums">
                {formatNumber(nextProgress.remainingPoints, lang)} {t.rewards.pointsLeft}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-amber-300 transition-all duration-500"
                style={{ width: `${nextProgress.progressPercent}%` }}
              />
            </div>
          </div>
        ) : null}
      </section>

      {/* Sub-tabs */}
      <div className="flex gap-1 rounded-2xl border border-ledger-border bg-ledger-surface p-1">
        {(
          [
            { id: "catalog", label: t.rewards.benefitsCatalog, icon: Gift },
            { id: "history", label: t.rewards.redemptionsHistory, icon: Clock },
            { id: "ledger", label: t.rewards.pointsLedger, icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                void triggerHaptic("light");
                setSubTab(tab.id);
              }}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-bold transition ${
                active
                  ? "bg-ledger-forest text-white shadow-sm"
                  : "text-ledger-secondary hover:text-ledger-ink"
              }`}
            >
              <Icon size={13} className="shrink-0" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Benefits Catalog */}
      {subTab === "catalog" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {!data || data.benefits.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-ledger-border bg-ledger-surface p-6 text-center text-sm text-ledger-muted">
              {t.rewards.noBenefits}
            </div>
          ) : (
            data.benefits.map((benefit) => {
              const title = lang === "bn" ? benefit.titleBn : benefit.titleEn;
              const deduplicatedValue = formatDeduplicatedValue(
                title,
                benefit.monetaryValueBdt,
              );
              const cardState = getBenefitCardState({
                userPoints: points,
                pointsRequired: benefit.pointsRequired,
                stock: benefit.stock,
              });
              const disabled = cardState.ctaState !== "REDEEM";

              return (
                <div
                  key={benefit.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
                >
                  {/* Element 1: Compact category pill + concise title */}
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1 truncate rounded-full bg-ledger-accent-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ledger-accentInk">
                        <Wallet size={11} className="shrink-0" />
                        <span className="truncate">
                          {t.rewards.benefitTypes[benefit.benefitType]}
                        </span>
                      </span>
                      {deduplicatedValue ? (
                        <span className="shrink-0 font-mono text-xs font-extrabold text-ledger-forest tabular-nums">
                          {deduplicatedValue}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-2 min-w-0 truncate text-sm font-bold text-ledger-ink">
                      {title}
                    </h3>
                  </div>

                  {/* Element 2 & 3: Bold points cost (+ optional low-stock badge) + compact right-aligned CTA */}
                  <div className="flex items-center justify-between gap-2 border-t border-ledger-border pt-3">
                    <div className="min-w-0">
                      <span className="block truncate font-mono text-sm font-extrabold text-ledger-ink tabular-nums">
                        {formatNumber(benefit.pointsRequired, lang)}{" "}
                        {t.rewards.pointsUnit}
                      </span>
                      {cardState.stockBadge === "LOW" && benefit.stock !== null ? (
                        <span className="mt-0.5 inline-block text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          {formatNumber(benefit.stock, lang)} {t.rewards.lowStockLeft}
                        </span>
                      ) : null}
                    </div>
                    <Button
                      size="small"
                      className="shrink-0 whitespace-nowrap"
                      disabled={disabled}
                      onClick={() => {
                        void triggerHaptic("light");
                        setPayoutAccount("");
                        setSelectedBenefit(benefit);
                      }}
                    >
                      {cardState.ctaState === "SOLD_OUT"
                        ? t.rewards.outOfStock
                        : cardState.ctaState === "LOCKED"
                          ? `${t.rewards.needPrefix} ${formatNumber(cardState.missingPoints, lang)} ${t.rewards.pointsUnit}`
                          : t.rewards.redeemBtn}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* Redemptions History */}
      {subTab === "history" ? (
        <div className="space-y-2.5">
          {!data || data.redemptions.length === 0 ? (
            <div className="rounded-2xl border border-ledger-border bg-ledger-surface p-6 text-center text-sm text-ledger-muted">
              {t.rewards.noRedemptions}
            </div>
          ) : (
            data.redemptions.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ledger-ink">
                    {lang === "bn" ? r.benefit.titleBn : r.benefit.titleEn}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ledger-muted">
                    {r.payoutAccount ? `${r.payoutAccount} · ` : ""}
                    {formatRelativeTime(r.createdAt, lang)}
                  </p>
                  {r.adminNote ? (
                    <p className="mt-1 text-xs text-ledger-secondary">
                      {r.adminNote}
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getRedemptionBadgeStyle(
                      r.status,
                    )}`}
                  >
                    {r.status === "FULFILLED" ? (
                      <CheckCircle2 size={11} />
                    ) : r.status === "REJECTED" ? (
                      <XCircle size={11} />
                    ) : (
                      <Clock size={11} />
                    )}
                    {t.statuses[r.status]}
                  </span>
                  <p className="mt-1 font-mono text-xs font-bold text-ledger-ink tabular-nums">
                    -{r.pointsSpent} {t.rewards.pointsUnit}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* Points Ledger */}
      {subTab === "ledger" ? (
        <div className="space-y-2">
          {!data || data.transactions.length === 0 ? (
            <div className="rounded-2xl border border-ledger-border bg-ledger-surface p-6 text-center text-sm text-ledger-muted">
              {t.rewards.noTransactions}
            </div>
          ) : (
            data.transactions.map((tx) => {
              const isPositive = tx.points >= 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isPositive
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      <Coins size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ledger-ink">
                        {tx.description}
                      </p>
                      <p className="text-[10px] text-ledger-muted">
                        {formatRelativeTime(tx.createdAt, lang)} · Bal:{" "}
                        <span className="font-mono tabular-nums">
                          {tx.balanceAfter}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                      isPositive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {isPositive ? `+${tx.points}` : tx.points}
                  </span>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* Redeem Confirmation Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedBenefit)}
        onClose={() => setSelectedBenefit(null)}
        title={
          selectedBenefit
            ? lang === "bn"
              ? selectedBenefit.titleBn
              : selectedBenefit.titleEn
            : ""
        }
      >
        {selectedBenefit ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ledger-secondary">
              {lang === "bn"
                ? selectedBenefit.descriptionBn
                : selectedBenefit.descriptionEn}
            </p>
            <div className="rounded-2xl border border-ledger-border bg-ledger-recessed px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-ledger-muted">
                {t.rewards.redemptionRulesLabel}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ledger-secondary">
                {t.rewards.rateRuleHint}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-ledger-border bg-ledger-recessed px-4 py-3">
              <span className="text-xs font-semibold text-ledger-secondary">
                {t.rewards.redeemBtn}
              </span>
              <span className="font-mono text-base font-extrabold text-ledger-forest tabular-nums">
                {formatNumber(selectedBenefit.pointsRequired, lang)} {t.rewards.pointsUnit}
              </span>
            </div>

            {requiresPayoutAccount(selectedBenefit.benefitType) ? (
              <Field
                label={t.rewards.payoutAccountLabel}
                placeholder={t.rewards.payoutAccountPlaceholder}
                value={payoutAccount}
                onChange={(e) => setPayoutAccount(e.target.value)}
              />
            ) : null}

            <div className="flex gap-2 pt-1">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setSelectedBenefit(null)}
              >
                {t.common.cancel}
              </Button>
              <Button
                className="flex-1"
                disabled={redeeming}
                onClick={handleConfirmRedeem}
              >
                {redeeming ? t.rewards.redeeming : t.rewards.confirmRedeem}
              </Button>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
