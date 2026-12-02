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
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { ListingCardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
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

interface PasswordResetRecord {
  id: string;
  identifier: string;
  status: "PENDING" | "HANDLED";
  createdAt: string;
}

interface AdminStats {
  totalPosts: number;
  completedPickups: number;
  pendingRecyclers: number;
  openDisputes: number;
  pendingResets: number;
}

interface AdminOverviewResponse {
  recyclers: AdminRecyclerRecord[];
  rates: MarketRateItem[];
  disputes: DisputeItem[];
  passwordResets: PasswordResetRecord[];
  stats: AdminStats;
}

export function AdminDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>("verify");
  const [moderationView, setModerationView] = useState<"disputes" | "resets">(
    "disputes",
  );
  const [recyclers, setRecyclers] = useState<AdminRecyclerRecord[]>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [passwordResets, setPasswordResets] = useState<PasswordResetRecord[]>(
    [],
  );
  const [stats, setStats] = useState<AdminStats>({
    totalPosts: 0,
    completedPickups: 0,
    pendingRecyclers: 0,
    openDisputes: 0,
    pendingResets: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rateDrafts, setRateDrafts] = useState<
    Record<string, { min: string; max: string }>
  >({});
  const [nidLightbox, setNidLightbox] = useState<{
    src: string;
    title: string;
  } | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const { response, result } = await apiFetch<AdminOverviewResponse>(
        "/api/admin/overview",
      );

      if (response.ok && result.success && result.data) {
        const overview = result.data;
        setRecyclers(overview.recyclers);
        setRates(overview.rates);
        setDisputes(overview.disputes);
        setPasswordResets(overview.passwordResets ?? []);
        setStats(overview.stats);

        const drafts: Record<string, { min: string; max: string }> = {};
        for (const r of overview.rates) {
          drafts[r.category] = {
            min: String(r.minPriceBdt),
            max: String(r.maxPriceBdt),
          };
        }
        setRateDrafts(drafts);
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
        showToast({
          title: status === "VERIFIED" ? "Recycler approved" : "Recycler rejected",
          tone: status === "VERIFIED" ? "success" : "ochre",
        });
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
        showToast({
          title: `${WASTE_CATEGORY_META[category].shortLabel} rate updated`,
        });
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
        showToast({
          title: status === "RESOLVED" ? "Dispute resolved" : "Dispute reopened",
        });
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleResetRequestStatus = async (
    resetId: string,
    status: "PENDING" | "HANDLED",
  ) => {
    setBusyId(resetId);
    try {
      const { response } = await apiFetch(
        `/api/admin/password-resets/${resetId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      if (response.ok) {
        void triggerHaptic("success");
        showToast({
          title:
            status === "HANDLED"
              ? "Reset request marked handled"
              : "Reset request reopened",
        });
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
              ? "Disputes & Resets"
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
          label: "Queue",
          icon: AlertTriangle,
          badge: stats.openDisputes + stats.pendingResets,
        },
        { id: "profile", label: "Profile", icon: UserIcon },
      ]}
    >
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Card className="p-3.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
            Total Posts
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ledger-ink">
            {stats.totalPosts}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
            Completed Pickups
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ledger-forest">
            {stats.completedPickups}
          </p>
        </Card>
      </div>

      {activeTab === "verify" ? (
        <div className="space-y-3">
          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : recyclers.length === 0 ? (
            <EmptyState
              variant="ledger"
              title="No recycler accounts yet"
              description="Registered recycler businesses will appear here for NID verification."
            />
          ) : (
            recyclers.map((rec) => (
              <Card key={rec.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-ledger-ink">
                      {rec.businessName}
                    </h2>
                    <p className="mt-0.5 text-xs text-ledger-secondary">
                      {rec.user.fullName} · {rec.user.area}
                    </p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-ledger-muted">
                      {rec.user.phone} · {rec.serviceRadiusKm} km
                    </p>
                  </div>
                  <StatusBadge status={rec.verificationStatus} />
                </div>

                <div className="mt-3 rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
                    NID Number
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ledger-ink">
                    {rec.nidNumber}
                  </p>
                  {rec.nidPhotoUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setNidLightbox({
                          src: rec.nidPhotoUrl as string,
                          title: `${rec.businessName} NID`,
                        })
                      }
                      className="mt-2 block w-full overflow-hidden rounded-lg border border-ledger-border transition active:scale-[0.99]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rec.nidPhotoUrl}
                        alt={`NID for ${rec.businessName}`}
                        className="h-36 w-full object-cover"
                      />
                    </button>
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
          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : (
            rates.map((rate) => {
              const draft = rateDrafts[rate.category] ?? {
                min: String(rate.minPriceBdt),
                max: String(rate.maxPriceBdt),
              };
              const meta = WASTE_CATEGORY_META[rate.category];
              return (
                <Card key={rate.id} className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-ledger-ink">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.swatchColor }}
                      />
                      {meta.label}
                    </h2>
                    <span className="font-mono text-xs font-semibold tabular-nums text-ledger-forest">
                      ৳{rate.minPriceBdt}–{rate.maxPriceBdt}/kg
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Field
                      label="Min (৳/kg)"
                      type="number"
                      inputMode="decimal"
                      inputClassName="font-mono font-semibold tabular-nums"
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
                      inputClassName="font-mono font-semibold tabular-nums"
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
                    ) : (
                      <Check size={14} />
                    )}
                    Save Rate
                  </Button>
                </Card>
              );
            })
          )}
        </div>
      ) : null}

      {activeTab === "disputes" ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed p-1">
            <button
              type="button"
              onClick={() => setModerationView("disputes")}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition ${
                moderationView === "disputes"
                  ? "bg-ledger-surface text-ledger-ink shadow-ledger"
                  : "text-ledger-muted hover:text-ledger-ink"
              }`}
            >
              Disputes ({stats.openDisputes})
            </button>
            <button
              type="button"
              onClick={() => setModerationView("resets")}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition ${
                moderationView === "resets"
                  ? "bg-ledger-surface text-ledger-ink shadow-ledger"
                  : "text-ledger-muted hover:text-ledger-ink"
              }`}
            >
              Reset Requests ({stats.pendingResets})
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : moderationView === "disputes" ? (
            disputes.length === 0 ? (
              <EmptyState
                variant="ledger"
                title="No disputes reported"
                description="Transaction issues filed by households or recyclers will appear here."
              />
            ) : (
              disputes.map((d) => (
                <Card key={d.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-ledger-ink">
                        {d.reason}
                      </h2>
                      <p className="mt-0.5 text-xs text-ledger-secondary">
                        {d.post?.title} ({d.post?.area})
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="mt-2.5 rounded-xl border border-ledger-border bg-ledger-recessed/70 p-3 text-xs leading-relaxed text-ledger-ink">
                    {d.details}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-ledger-secondary">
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
            )
          ) : passwordResets.length === 0 ? (
            <EmptyState
              variant="ledger"
              title="No password reset requests"
              description="Submitted account recovery requests will appear here for support follow-up."
            />
          ) : (
            passwordResets.map((req) => (
              <Card key={req.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-ledger-ink">
                      {req.identifier}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ledger-muted">
                      Submitted{" "}
                      {new Date(req.createdAt).toLocaleString("en-BD", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
                <div className="mt-3 flex justify-end border-t border-ledger-border pt-3">
                  {req.status === "PENDING" ? (
                    <Button
                      size="small"
                      disabled={busyId === req.id}
                      onClick={() => handleResetRequestStatus(req.id, "HANDLED")}
                    >
                      Mark Handled
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={busyId === req.id}
                      onClick={() => handleResetRequestStatus(req.id, "PENDING")}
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

      <ImageLightbox
        images={nidLightbox ? [nidLightbox.src] : []}
        initialIndex={nidLightbox ? 0 : null}
        altPrefix={nidLightbox?.title ?? "NID"}
        onClose={() => setNidLightbox(null)}
      />
    </MobileAppShell>
  );
}
