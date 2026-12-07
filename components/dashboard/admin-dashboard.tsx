"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AuditLogsSection } from "@/components/admin/audit-logs-section";
import { CollectorsSection } from "@/components/admin/collectors-section";
import { CommunitySection } from "@/components/admin/community-section";
import { HubInventorySection } from "@/components/admin/hub-inventory-section";
import type {
  AdminCollectorRecord,
  AdminOverviewResponse,
  AdminSection,
  AdminStats,
  CategoryBreakdownItem,
  PasswordResetRecord,
  RecentCollectionItem,
} from "@/components/admin/admin-types";
import {
  DisputesSection,
  RatesSection,
  ResetsSection,
} from "@/components/admin/moderation-sections";
import { OverviewSection } from "@/components/admin/overview-section";
import { PostsSection } from "@/components/admin/posts-section";
import { ReportsSection } from "@/components/admin/reports-section";
import { RewardsSection } from "@/components/admin/rewards-section";
import { UsersSection } from "@/components/admin/users-section";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type {
  DisputeItem,
  MarketRateItem,
  WasteCategory,
} from "@/types/marketplace";

const INITIAL_STATS: AdminStats = {
  totalPosts: 0,
  openPosts: 0,
  activePickups: 0,
  pendingHubIntake: 0,
  cancelledPosts: 0,
  completedPickups: 0,
  totalCollections: 0,
  hiddenPosts: 0,
  totalVolumeKg: 0,
  totalValueBdt: 0,
  totalHubStockKg: 0,
  totalBulkSalesCount: 0,
  totalBulkSalesKg: 0,
  totalBulkRevenueBdt: 0,
  totalPointsIssued: 0,
  totalPointsRedeemed: 0,
  pendingRedemptions: 0,
  totalUsers: 0,
  householdCount: 0,
  collectorCount: 0,
  verifiedCollectors: 0,
  pendingCollectors: 0,
  suspendedUsers: 0,
  mutedUsers: 0,
  openDisputes: 0,
  pendingResets: 0,
  openReports: 0,
  totalComments: 0,
  hiddenComments: 0,
  totalPostLikes: 0,
  totalCommentLikes: 0,
};

export function AdminDashboard() {
  const { showToast } = useToast();
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [collectors, setCollectors] = useState<AdminCollectorRecord[]>([]);
  const [hubs, setHubs] = useState<Array<{ id: string; name: string; area: string }>>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [passwordResets, setPasswordResets] = useState<PasswordResetRecord[]>(
    [],
  );
  const [stats, setStats] = useState<AdminStats>(INITIAL_STATS);
  const [categoryBreakdown, setCategoryBreakdown] = useState<
    CategoryBreakdownItem[]
  >([]);
  const [recentCollections, setRecentCollections] = useState<
    RecentCollectionItem[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justConfirmedId, setJustConfirmedId] = useState<string | null>(null);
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
      const [{ response, result }, hubsRes] = await Promise.all([
        apiFetch<AdminOverviewResponse>("/api/admin/overview"),
        apiFetch<{ hubs: Array<{ id: string; name: string; area: string }> }>(
          "/api/admin/hubs",
        ),
      ]);

      if (hubsRes.response.ok && hubsRes.result.success && hubsRes.result.data) {
        setHubs(hubsRes.result.data.hubs);
      }

      if (response.ok && result.success && result.data) {
        const overview = result.data;
        setCollectors(overview.collectors);
        setRates(overview.rates);
        setDisputes(overview.disputes);
        setPasswordResets(overview.passwordResets ?? []);
        setStats(overview.stats);
        setCategoryBreakdown(overview.categoryBreakdown ?? []);
        setRecentCollections(overview.recentCollections ?? []);
        setLastSyncedAt(new Date());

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

  const sseConnected = useRealtimeEvents((event) => {
    if (
      event.type === "admin:updated" ||
      event.type === "community:post_created" ||
      event.type === "community:post_updated" ||
      event.type === "community:post_deleted" ||
      event.type === "marketplace:pickup_claimed" ||
      event.type === "marketplace:hub_verified" ||
      event.type === "marketplace:pickup_updated"
    ) {
      void loadData(false);
      setRefreshKey((k) => k + 1);
    }
  }, true);

  useForegroundPolling(
    () => {
      void loadData(false);
    },
    sseConnected ? 20_000 : 6_000,
    true,
  );

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
    void loadData(true);
  };

  const handleVerify = async (
    collectorProfileId: string,
    status: "VERIFIED" | "REJECTED",
  ) => {
    setBusyId(collectorProfileId);
    try {
      const { response } = await apiFetch(
        `/api/admin/collectors/${collectorProfileId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      if (response.ok) {
        void triggerHaptic(status === "VERIFIED" ? "success" : "warning");
        if (status === "VERIFIED") {
          setJustConfirmedId(collectorProfileId);
          window.setTimeout(() => setJustConfirmedId(null), 2200);
        }
        showToast({
          title:
            status === "VERIFIED" ? "Collector approved" : "Collector rejected",
          tone: status === "VERIFIED" ? "success" : "ochre",
        });
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignHub = async (
    collectorProfileId: string,
    assignedHubId: string | null,
  ) => {
    setBusyId(collectorProfileId);
    try {
      const { response } = await apiFetch(
        `/api/admin/collectors/${collectorProfileId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ assignedHubId }),
        },
      );
      if (response.ok) {
        showToast({ title: "Collector hub updated", tone: "success" });
        await loadData();
      }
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
        setJustConfirmedId(category);
        window.setTimeout(() => setJustConfirmedId(null), 2200);
        showToast({
          title: `${WASTE_CATEGORY_META[category].shortLabel} rate updated`,
        });
        await loadData();
      } else if (!result.success) {
        showToast({
          title: result.error?.message ?? "Unable to update rate.",
          tone: "danger",
        });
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
          title:
            status === "RESOLVED" ? "Dispute resolved" : "Dispute reopened",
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
    <AdminShell
      activeSection={activeSection}
      onSectionChange={setActiveSection}
      stats={stats}
      refreshing={refreshing}
      lastSyncedAt={lastSyncedAt}
      onRefresh={handleRefresh}
    >
      {activeSection === "overview" ? (
        <OverviewSection
          stats={stats}
          categoryBreakdown={categoryBreakdown}
          recentCollections={recentCollections}
          loading={loading}
          onNavigate={setActiveSection}
        />
      ) : null}

      {activeSection === "collectors" ? (
        <CollectorsSection
          collectors={collectors}
          hubs={hubs}
          loading={loading}
          busyId={busyId}
          justConfirmedId={justConfirmedId}
          onVerify={(id, status) => void handleVerify(id, status)}
          onAssignHub={(id, hubId) => void handleAssignHub(id, hubId)}
          onInspectNid={(src, title) => setNidLightbox({ src, title })}
        />
      ) : null}

      {activeSection === "hubs" ? (
        <HubInventorySection onChanged={() => void loadData()} />
      ) : null}

      {activeSection === "rewards" ? (
        <RewardsSection onChanged={() => void loadData()} />
      ) : null}

      {activeSection === "posts" ? (
        <PostsSection
          refreshKey={refreshKey}
          onPostMutated={() => void loadData()}
        />
      ) : null}

      {activeSection === "community" ? (
        <CommunitySection
          refreshKey={refreshKey}
          onMutated={() => void loadData()}
        />
      ) : null}

      {activeSection === "reports" ? (
        <ReportsSection
          refreshKey={refreshKey}
          onModerated={() => void loadData()}
        />
      ) : null}

      {activeSection === "disputes" ? (
        <DisputesSection
          disputes={disputes}
          loading={loading}
          busyId={busyId}
          onUpdateStatus={(id, status) => void handleDisputeStatus(id, status)}
        />
      ) : null}

      {activeSection === "resets" ? (
        <ResetsSection
          resets={passwordResets}
          loading={loading}
          busyId={busyId}
          onUpdateStatus={(id, status) =>
            void handleResetRequestStatus(id, status)
          }
        />
      ) : null}

      {activeSection === "users" ? (
        <UsersSection
          refreshKey={refreshKey}
          onUserMutated={() => void loadData()}
        />
      ) : null}

      {activeSection === "rates" ? (
        <RatesSection
          rates={rates}
          rateDrafts={rateDrafts}
          loading={loading}
          busyId={busyId}
          justConfirmedId={justConfirmedId}
          onChangeDraft={(category, field, value) =>
            setRateDrafts((prev) => ({
              ...prev,
              [category]: {
                ...(prev[category] ?? { min: "", max: "" }),
                [field]: value,
              },
            }))
          }
          onSaveRate={(category) => void handleSaveRate(category)}
        />
      ) : null}

      {activeSection === "audit" ? (
        <AuditLogsSection refreshKey={refreshKey} />
      ) : null}

      <ImageLightbox
        images={nidLightbox ? [nidLightbox.src] : []}
        initialIndex={nidLightbox ? 0 : null}
        altPrefix={nidLightbox?.title ?? "NID"}
        onClose={() => setNidLightbox(null)}
      />
    </AdminShell>
  );
}
