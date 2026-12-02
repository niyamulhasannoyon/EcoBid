"use client";

import {
  AlertTriangle,
  BadgeCheck,
  Check,
  LoaderCircle,
  Scale,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MobileAppShell } from "@/components/mobile/app-shell";
import { ProfileTab, StatusBadge } from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import type {
  DisputeItem,
  MarketRateItem,
  WasteCategory,
} from "@/types/marketplace";

type AdminTab = "verify" | "rates" | "disputes" | "profile";

interface AdminRecyclerRecord {
  id: string;
  userId: string;
  businessName: string;
  nidNumber: string;
  nidPhotoUrl: string | null;
  serviceRadiusKm: number;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone: string;
    email: string;
    area: string;
    ratingAvg: number;
    ratingCount: number;
  };
}

interface AdminStats {
  totalPosts: number;
  completedPickups: number;
  pendingRecyclers: number;
  openDisputes: number;
}

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>("verify");
  const [recyclers, setRecyclers] = useState<AdminRecyclerRecord[]>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    totalPosts: 0,
    completedPickups: 0,
    pendingRecyclers: 0,
    openDisputes: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rateDrafts, setRateDrafts] = useState<
    Record<string, { min: string; max: string }>
  >({});
  const [rateNotice, setRateNotice] = useState("");

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [recyclersRes, ratesRes, disputesRes, overviewRes] =
        await Promise.all([
          apiFetch<{ recyclers: AdminRecyclerRecord[] }>("/api/admin/recyclers"),
          apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
          apiFetch<{ disputes: DisputeItem[] }>("/api/admin/disputes"),
          apiFetch<{ stats: AdminStats }>("/api/admin/overview"),
        ]);

      if (
        recyclersRes.response.ok &&
        recyclersRes.result.success &&
        recyclersRes.result.data
      ) {
        setRecyclers(recyclersRes.result.data.recyclers);
      }

      if (
        ratesRes.response.ok &&
        ratesRes.result.success &&
        ratesRes.result.data
      ) {
        setRates(ratesRes.result.data.rates);
        const drafts: Record<string, { min: string; max: string }> = {};
        for (const r of ratesRes.result.data.rates) {
          drafts[r.category] = {
            min: String(r.minPriceBdt),
            max: String(r.maxPriceBdt),
          };
        }
        setRateDrafts(drafts);
      }

      if (
        disputesRes.response.ok &&
        disputesRes.result.success &&
        disputesRes.result.data
      ) {
        setDisputes(disputesRes.result.data.disputes);
      }

      if (
        overviewRes.response.ok &&
        overviewRes.result.success &&
        overviewRes.result.data
      ) {
        setStats(overviewRes.result.data.stats);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleVerify = async (
    recyclerProfileId: string,
    status: "VERIFIED" | "REJECTED",
  ) => {
    setBusyId(recyclerProfileId);
    try {
      const { response } = await apiFetch(
        `/api/admin/recyclers/${recyclerProfileId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      if (response.ok) {
        void triggerHaptic(status === "VERIFIED" ? "success" : "warning");
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRate = async (category: WasteCategory) => {
    const draft = rateDrafts[category];
    if (!draft) return;
    setBusyId(category);
    setRateNotice("");
    try {
      const { response, result } = await apiFetch("/api/admin/rates", {
        method: "PATCH",
        body: JSON.stringify({
          category,
          minPriceBdt: Number(draft.min),
          maxPriceBdt: Number(draft.max),
        }),
      });
      if (response.ok && result.success) {
        void triggerHaptic("success");
        setRateNotice(`${WASTE_CATEGORY_META[category].shortLabel} rate updated.`);
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDisputeStatus = async (
    disputeId: string,
    status: "OPEN" | "RESOLVED",
  ) => {
    setBusyId(disputeId);
    try {
      const { response } = await apiFetch(`/api/admin/disputes/${disputeId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (response.ok) {
        void triggerHaptic("success");
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <MobileAppShell<AdminTab>
      title={
        activeTab === "verify"
          ? "NID Verification"
          : activeTab === "rates"
            ? "Market Rates"
            : activeTab === "disputes"
              ? "Disputes"
              : "Admin Account"
      }
      subtitle="Platform moderation & rates"
      roleBadge="Admin"
      onRefresh={() => void loadData(true)}
      refreshing={refreshing}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tabs={[
        {
          id: "verify",
          label: "Verify",
          icon: ShieldCheck,
          badge: stats.pendingRecyclers,
        },
        { id: "rates", label: "Rates", icon: Scale },
        {
          id: "disputes",
          label: "Disputes",
          icon: AlertTriangle,
          badge: stats.openDisputes,
        },
        { id: "profile", label: "Profile", icon: UserIcon },
      ]}
    >
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Card className="p-3">
          <p className="text-[11px] text-[#A1A1AA]">Total Posts</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#FAFAFA]">
            {stats.totalPosts}
          </p>
        </Card>
        <Card className="p-3">
          <p className="text-[11px] text-[#A1A1AA]">Completed Pickups</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#10B981]">
            {stats.completedPickups}
          </p>
        </Card>
      </div>

      {activeTab === "verify" ? (
        <div className="space-y-3">
          {loading ? (
            <Card className="p-6 text-center text-xs text-[#A1A1AA]">
              Loading recycler queue...
            </Card>
          ) : recyclers.length === 0 ? (
            <Card className="p-6 text-center text-xs text-[#A1A1AA]">
              No recycler accounts registered yet.
            </Card>
          ) : (
            recyclers.map((rec) => (
              <Card key={rec.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#FAFAFA]">
                      {rec.businessName}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#A1A1AA]">
                      {rec.user.fullName} · {rec.user.area}
                    </p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[#A1A1AA]">
                      {rec.user.phone} · {rec.serviceRadiusKm} km
                    </p>
                  </div>
                  <StatusBadge status={rec.verificationStatus} />
                </div>

                <div className="mt-3 rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2">
                  <p className="text-[11px] text-[#A1A1AA]">NID Number</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">
                    {rec.nidNumber}
                  </p>
                  {rec.nidPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={rec.nidPhotoUrl}
                      alt={`NID for ${rec.businessName}`}
                      className="mt-2 h-36 w-full rounded-lg border border-[#27272A] object-cover"
                    />
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    size="small"
                    disabled={
                      busyId === rec.id || rec.verificationStatus === "VERIFIED"
                    }
                    onClick={() => handleVerify(rec.id, "VERIFIED")}
                  >
                    {busyId === rec.id ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <BadgeCheck size={14} />
                    )}
                    Approve
                  </Button>
                  <Button
                    size="small"
                    variant="danger"
                    disabled={
                      busyId === rec.id || rec.verificationStatus === "REJECTED"
                    }
                    onClick={() => handleVerify(rec.id, "REJECTED")}
                  >
                    <X size={14} /> Reject
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {activeTab === "rates" ? (
        <div className="space-y-3">
          {rateNotice ? (
            <p className="flex items-center gap-1.5 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5 text-xs text-[#10B981]">
              <Check size={14} /> {rateNotice}
            </p>
          ) : null}
          {rates.map((rate) => {
            const draft = rateDrafts[rate.category] ?? {
              min: String(rate.minPriceBdt),
              max: String(rate.maxPriceBdt),
            };
            return (
              <Card key={rate.id} className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#FAFAFA]">
                    {WASTE_CATEGORY_META[rate.category].label}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[#10B981]">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}/kg
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field
                    label="Min (৳/kg)"
                    type="number"
                    inputMode="decimal"
                    className="font-mono tabular-nums"
                    value={draft.min}
                    onChange={(e) =>
                      setRateDrafts((prev) => ({
                        ...prev,
                        [rate.category]: { ...draft, min: e.target.value },
                      }))
                    }
                  />
                  <Field
                    label="Max (৳/kg)"
                    type="number"
                    inputMode="decimal"
                    className="font-mono tabular-nums"
                    value={draft.max}
                    onChange={(e) =>
                      setRateDrafts((prev) => ({
                        ...prev,
                        [rate.category]: { ...draft, max: e.target.value },
                      }))
                    }
                  />
                </div>
                <Button
                  size="small"
                  variant="secondary"
                  className="mt-3 w-full"
                  disabled={busyId === rate.category}
                  onClick={() => handleSaveRate(rate.category)}
                >
                  {busyId === rate.category ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : null}
                  Save Rate
                </Button>
              </Card>
            );
          })}
        </div>
      ) : null}

      {activeTab === "disputes" ? (
        <div className="space-y-3">
          {disputes.length === 0 ? (
            <Card className="p-6 text-center text-xs text-[#A1A1AA]">
              No disputes reported.
            </Card>
          ) : (
            disputes.map((d) => (
              <Card key={d.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#FAFAFA]">
                      {d.reason}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#A1A1AA]">
                      {d.post?.title} ({d.post?.area})
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
                <p className="mt-2.5 rounded-xl border border-[#27272A] bg-[#09090B] p-3 text-xs leading-relaxed text-[#FAFAFA]">
                  {d.details}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>
                    {d.reporter?.fullName} ({d.reporter?.role}) ·{" "}
                    <span className="font-mono tabular-nums">
                      {d.reporter?.phone}
                    </span>
                  </span>
                  {d.status === "OPEN" ? (
                    <Button
                      size="small"
                      disabled={busyId === d.id}
                      onClick={() => handleDisputeStatus(d.id, "RESOLVED")}
                    >
                      Resolve
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={busyId === d.id}
                      onClick={() => handleDisputeStatus(d.id, "OPEN")}
                    >
                      Reopen
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {activeTab === "profile" ? <ProfileTab /> : null}
    </MobileAppShell>
  );
}
