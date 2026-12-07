"use client";

import {
  Award,
  CheckCircle2,
  Gift,
  LoaderCircle,
  Plus,
  Settings,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import type {
  BenefitTargetRole,
  BenefitType,
  RewardBenefitItem,
  RewardConfigItem,
  RewardRedemptionItem,
} from "@/types/rewards";

export function RewardsSection({ onChanged }: { onChanged: () => void }) {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<RewardConfigItem | null>(null);
  const [benefits, setBenefits] = useState<RewardBenefitItem[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemptionItem[]>([]);

  // Config drafts
  const [householdPtsPerBdt, setHouseholdPtsPerBdt] = useState("1");
  const [collectorPtsPerBdt, setCollectorPtsPerBdt] = useState("0.5");
  const [collectorBasePts, setCollectorBasePts] = useState("0");
  const [savingConfig, setSavingConfig] = useState(false);

  // New Benefit form
  const [showNewBenefit, setShowNewBenefit] = useState(false);
  const [titleEn, setTitleEn] = useState("");
  const [titleBn, setTitleBn] = useState("");
  const [descEn, setDescEn] = useState("");
  const [descBn, setDescBn] = useState("");
  const [benefitType, setBenefitType] = useState<BenefitType>("MOBILE_RECHARGE");
  const [pointsRequired, setPointsRequired] = useState("10000");
  const [monetaryValueBdt, setMonetaryValueBdt] = useState("100");
  const [targetRole, setTargetRole] = useState<BenefitTargetRole>("ALL");
  const [creatingBenefit, setCreatingBenefit] = useState(false);

  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, benRes, redRes] = await Promise.all([
        apiFetch<{ config: RewardConfigItem }>("/api/admin/rewards/config"),
        apiFetch<{ benefits: RewardBenefitItem[] }>("/api/admin/benefits"),
        apiFetch<{ redemptions: RewardRedemptionItem[] }>(
          "/api/admin/redemptions",
        ),
      ]);

      if (cfgRes.response.ok && cfgRes.result.success && cfgRes.result.data) {
        const c = cfgRes.result.data.config;
        setConfig(c);
        setHouseholdPtsPerBdt(String(c.householdPointsPerBdt));
        setCollectorPtsPerBdt(String(c.collectorPointsPerBdt));
        setCollectorBasePts(String(c.collectorBasePickupPoints));
      }
      if (benRes.response.ok && benRes.result.success && benRes.result.data) {
        setBenefits(benRes.result.data.benefits);
      }
      if (redRes.response.ok && redRes.result.success && redRes.result.data) {
        setRedemptions(redRes.result.data.redemptions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    const { response, result } = await apiFetch("/api/admin/rewards/config", {
      method: "PATCH",
      body: JSON.stringify({
        householdPointsPerBdt: Number(householdPtsPerBdt),
        collectorPointsPerBdt: Number(collectorPtsPerBdt),
        collectorBasePickupPoints: Number(collectorBasePts),
      }),
    });
    setSavingConfig(false);

    if (!response.ok || !result.success) {
      showToast({ title: result.error?.message ?? "Failed to update config.", tone: "danger" });
      return;
    }

    showToast({ title: "Reward rates updated!", tone: "success" });
    await loadAll();
    onChanged();
  };

  const handleCreateBenefit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBenefit(true);
    const { response, result } = await apiFetch("/api/admin/benefits", {
      method: "POST",
      body: JSON.stringify({
        titleEn,
        titleBn,
        descriptionEn: descEn,
        descriptionBn: descBn,
        benefitType,
        pointsRequired: Number(pointsRequired),
        monetaryValueBdt: monetaryValueBdt ? Number(monetaryValueBdt) : null,
        targetRole,
      }),
    });
    setCreatingBenefit(false);

    if (!response.ok || !result.success) {
      showToast({ title: result.error?.message ?? "Failed to create benefit.", tone: "danger" });
      return;
    }

    showToast({ title: "Benefit created!", tone: "success" });
    setShowNewBenefit(false);
    setTitleEn("");
    setTitleBn("");
    setDescEn("");
    setDescBn("");
    await loadAll();
    onChanged();
  };

  const handleToggleBenefit = async (benefit: RewardBenefitItem) => {
    const { response, result } = await apiFetch(
      `/api/admin/benefits/${benefit.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ isActive: !benefit.isActive }),
      },
    );
    if (!response.ok || !result.success) {
      showToast({ title: "Failed to update benefit.", tone: "danger" });
      return;
    }
    await loadAll();
  };

  const handleProcessRedemption = async (
    id: string,
    status: "APPROVED" | "FULFILLED" | "REJECTED",
  ) => {
    setProcessingId(id);
    const { response, result } = await apiFetch(
      `/api/admin/redemptions/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    );
    setProcessingId(null);

    if (!response.ok || !result.success) {
      showToast({ title: result.error?.message ?? "Unable to process redemption.", tone: "danger" });
      return;
    }

    showToast({
      title:
        status === "REJECTED"
          ? "Redemption rejected & points refunded."
          : `Redemption marked ${status.toLowerCase()}.`,
      tone: "success",
    });
    await loadAll();
    onChanged();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-ledger-muted">
        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Loading Rewards
        &amp; Redemptions...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Reward Config */}
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-ledger-forest" />
          <h2 className="text-base font-extrabold text-ledger-ink">
            Reward Points Configuration
          </h2>
        </div>

        <form
          onSubmit={handleSaveConfig}
          className="mt-4 grid gap-3 sm:grid-cols-4"
        >
          <Field
            label="Household Pts / BDT"
            type="number"
            step="0.1"
            min="0.1"
            value={householdPtsPerBdt}
            onChange={(e) => setHouseholdPtsPerBdt(e.target.value)}
          />
          <Field
            label="Collector Pts / BDT"
            type="number"
            step="0.1"
            min="0.1"
            value={collectorPtsPerBdt}
            onChange={(e) => setCollectorPtsPerBdt(e.target.value)}
          />
          <Field
            label="Collector Base / Drop-Off"
            type="number"
            step="1"
            min="0"
            value={collectorBasePts}
            onChange={(e) => setCollectorBasePts(e.target.value)}
          />
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={savingConfig}>
              {savingConfig ? "Saving..." : "Save Rates"}
            </Button>
          </div>
        </form>
        {config ? (
          <p className="mt-2 text-[11px] text-ledger-muted">
            Last updated: {new Date(config.updatedAt).toLocaleString()}
          </p>
        ) : null}
      </section>

      {/* 2. Pending & Recent Redemptions */}
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-ledger-forest" />
          <h2 className="text-base font-extrabold text-ledger-ink">
            Redemption Requests ({redemptions.length})
          </h2>
        </div>

        {redemptions.length === 0 ? (
          <p className="mt-3 text-xs text-ledger-muted">
            No redemption requests yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {redemptions.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/40 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-bold text-ledger-ink">
                    {r.benefit.titleEn} ·{" "}
                    <span className="font-mono text-ledger-forest">
                      {r.pointsSpent} pts
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-ledger-secondary">
                    {r.user?.fullName} ({r.user?.role}) · {r.user?.phone}
                    {r.payoutAccount ? ` · Payout: ${r.payoutAccount}` : ""}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold uppercase text-ledger-muted">
                    Status: {r.status}
                  </p>
                </div>

                {r.status === "PENDING" || r.status === "APPROVED" ? (
                  <div className="flex flex-wrap gap-2">
                    {r.status === "PENDING" ? (
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={processingId === r.id}
                        onClick={() =>
                          void handleProcessRedemption(r.id, "APPROVED")
                        }
                      >
                        Approve
                      </Button>
                    ) : null}
                    <Button
                      size="small"
                      disabled={processingId === r.id}
                      onClick={() =>
                        void handleProcessRedemption(r.id, "FULFILLED")
                      }
                    >
                      <CheckCircle2 size={14} /> Fulfill
                    </Button>
                    <Button
                      size="small"
                      variant="danger"
                      disabled={processingId === r.id}
                      onClick={() =>
                        void handleProcessRedemption(r.id, "REJECTED")
                      }
                    >
                      <XCircle size={14} /> Reject &amp; Refund
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Benefits Catalog CRUD */}
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-ledger-forest" />
            <h2 className="text-base font-extrabold text-ledger-ink">
              Benefits Catalog ({benefits.length})
            </h2>
          </div>
          <Button
            size="small"
            variant="secondary"
            onClick={() => setShowNewBenefit((v) => !v)}
          >
            <Plus size={14} /> Add Benefit
          </Button>
        </div>

        {showNewBenefit ? (
          <form
            onSubmit={handleCreateBenefit}
            className="mt-4 grid gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/40 p-4 sm:grid-cols-2"
          >
            <Field
              label="Title (EN)"
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
            />
            <Field
              label="Title (BN)"
              required
              value={titleBn}
              onChange={(e) => setTitleBn(e.target.value)}
            />
            <Field
              label="Description (EN)"
              required
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
            />
            <Field
              label="Description (BN)"
              required
              value={descBn}
              onChange={(e) => setDescBn(e.target.value)}
            />
            <div>
              <label className="mb-1 block text-xs font-semibold text-ledger-secondary">
                Benefit Type
              </label>
              <select
                value={benefitType}
                onChange={(e) => setBenefitType(e.target.value as BenefitType)}
                className="h-11 w-full rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink"
              >
                <option value="CASH_BKASH">bKash Cashout</option>
                <option value="CASH_NAGAD">Nagad Cashout</option>
                <option value="MOBILE_RECHARGE">Mobile Top-up (Min ৳100)</option>
                <option value="VOUCHER">Voucher</option>
                <option value="BILL_DISCOUNT">Bill Discount</option>
                <option value="COLLECTOR_PERK">Collector Perk</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ledger-secondary">
                Target Role
              </label>
              <select
                value={targetRole}
                onChange={(e) =>
                  setTargetRole(e.target.value as BenefitTargetRole)
                }
                className="h-11 w-full rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink"
              >
                <option value="ALL">All Users</option>
                <option value="HOUSEHOLD">Household Only</option>
                <option value="COLLECTOR">Collector Only</option>
              </select>
            </div>
            <Field
              label="Points Required"
              type="number"
              min={benefitType === "MOBILE_RECHARGE" ? "10000" : "1"}
              required
              value={pointsRequired}
              onChange={(e) => setPointsRequired(e.target.value)}
            />
            <Field
              label={
                benefitType === "MOBILE_RECHARGE"
                  ? "Monetary Value (Min ৳100)"
                  : "Monetary Value (BDT, optional)"
              }
              type="number"
              min={benefitType === "MOBILE_RECHARGE" ? "100" : "1"}
              value={monetaryValueBdt}
              onChange={(e) => setMonetaryValueBdt(e.target.value)}
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="small"
                onClick={() => setShowNewBenefit(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="small" disabled={creatingBenefit}>
                {creatingBenefit ? "Creating..." : "Create Benefit"}
              </Button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {benefits.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface p-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ledger-ink">
                  {b.titleEn}
                </p>
                <p className="text-xs text-ledger-muted">
                  {b.pointsRequired} pts · {b.targetRole} ·{" "}
                  {b.isActive ? "Active" : "Inactive"}
                </p>
              </div>
              <Button
                size="small"
                variant={b.isActive ? "secondary" : "primary"}
                onClick={() => void handleToggleBenefit(b)}
              >
                {b.isActive ? "Disable" : "Enable"}
              </Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
