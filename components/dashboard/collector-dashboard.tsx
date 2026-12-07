"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Star,
  Truck,
  User as UserIcon,
  Users,
  Warehouse,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import { CommunityFeed } from "@/components/community/CommunityFeed";
import { MarketRatesStrip } from "@/components/dashboard/market-rates-strip";
import { RewardsPanel } from "@/components/dashboard/rewards-panel";
import { useLanguage } from "@/components/i18n/language-provider";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { MobileAppShell } from "@/components/mobile/app-shell";
import {
  DisputeBottomSheet,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { HeroLedgerSkeleton, ListingCardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta, getPickupWindowCompactLabel } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type { MarketRateItem, WastePostItem } from "@/types/marketplace";

type CollectorTab = "community" | "pickups" | "hub" | "rewards" | "profile";

export function CollectorDashboard() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<CollectorTab>("community");
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);

  const [pickups, setPickups] = useState<WastePostItem[]>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rewardPoints, setRewardPoints] = useState(user?.rewardPoints ?? 0);

  const [completeTarget, setCompleteTarget] = useState<WastePostItem | null>(null);
  const [actualWeight, setActualWeight] = useState("");
  const [pickupOtp, setPickupOtp] = useState("");
  const [completing, setCompleting] = useState(false);

  const [ratingTarget, setRatingTarget] = useState<{
    postId: string;
    name: string;
  } | null>(null);
  const [disputeTarget, setDisputeTarget] = useState<{
    postId: string;
    title: string;
  } | null>(null);
  const [chatPostId, setChatPostId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (
      tab === "community" ||
      tab === "pickups" ||
      tab === "hub" ||
      tab === "rewards" ||
      tab === "profile"
    ) {
      setActiveTab(tab);
    }
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [postsRes, ratesRes] = await Promise.all([
        apiFetch<{ pickups?: WastePostItem[] }>("/api/posts"),
        apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
      ]);
      if (postsRes.response.ok && postsRes.result.success && postsRes.result.data) {
        setPickups(postsRes.result.data.pickups ?? []);
      }
      if (ratesRes.response.ok && ratesRes.result.success && ratesRes.result.data) {
        setRates(ratesRes.result.data.rates);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (
        event.type === "marketplace:pickup_claimed" ||
        event.type === "marketplace:pickup_updated" ||
        event.type === "marketplace:hub_verified" ||
        event.type === "marketplace:pickup_message" ||
        event.type === "marketplace:pickup_messages_read" ||
        event.type === "rewards:updated"
      ) {
        void loadData(false);
      }
    },
    activeTab !== "profile",
  );

  useForegroundPolling(
    () => loadData(false),
    sseConnected ? 20_000 : 5_000,
    activeTab !== "profile",
  );

  const handleStartPickup = async (postId: string) => {
    void triggerHaptic("medium");
    const { response, result } = await apiFetch(
      `/api/posts/${encodeURIComponent(postId)}/start`,
      { method: "POST" },
    );
    if (!response.ok || !result.success) {
      showToast({
        title: result.error?.message ?? "Unable to start pickup.",
        tone: "danger",
      });
      return;
    }
    showToast({ title: t.collector.startPickup, tone: "success" });
    void loadData(false);
  };

  const handleCompleteHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget || completing) return;
    setCompleting(true);
    void triggerHaptic("medium");

    const { response, result } = await apiFetch(
      `/api/posts/${encodeURIComponent(completeTarget.id)}/complete`,
      {
        method: "POST",
        body: JSON.stringify({
          actualWeightKg: Number(actualWeight),
          pickupOtp: pickupOtp.trim(),
        }),
      },
    );

    setCompleting(false);
    if (!response.ok || !result.success) {
      showToast({
        title: result.error?.message ?? "Unable to verify handover.",
        tone: "danger",
      });
      return;
    }

    showToast({
      title: t.collector.pickupCompletedSuccess,
      tone: "success",
    });
    setCompleteTarget(null);
    setActualWeight("");
    setPickupOtp("");
    void loadData(false);
  };

  const verificationStatus = user?.collectorProfile?.verificationStatus ?? "PENDING";
  const isVerified = verificationStatus === "VERIFIED";

  const activePickups = pickups.filter(
    (p) =>
      p.status === "COLLECTOR_ASSIGNED" || p.status === "PICKUP_IN_PROGRESS",
  );
  const pendingHubDropoffs = pickups.filter((p) => p.status === "COLLECTED");
  const completedPickups = pickups.filter((p) => p.status === "COMPLETED");

  const assignedHub = user?.collectorProfile?.assignedHub;

  return (
    <MobileAppShell<CollectorTab>
      title={
        activeTab === "community"
          ? t.collector.dashboardTitle
          : activeTab === "pickups"
            ? t.collector.pickupsTab
            : activeTab === "hub"
              ? t.collector.hubDropoffTab
              : activeTab === "rewards"
                ? t.rewards.tabTitle
                : t.nav.profile
      }
      subtitle={user?.collectorProfile?.businessName ?? user?.area}
      onRefresh={() => {
        void loadData(true);
        if (activeTab === "community") {
          setCommunityRefreshKey((k) => k + 1);
        }
      }}
      refreshing={refreshing}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tabs={[
        { id: "community", label: t.nav.feed, icon: Users },
        {
          id: "pickups",
          label: t.nav.pickups,
          icon: Truck,
          badge: activePickups.length,
        },
        {
          id: "hub",
          label: "Hub",
          icon: Warehouse,
          badge: pendingHubDropoffs.length,
        },
        { id: "rewards", label: t.rewards.tabTitle.split(" ")[0], icon: Award },
        { id: "profile", label: t.nav.profile, icon: UserIcon },
      ]}
    >
      {/* NID Verification Gate Banner */}
      {!isVerified ? (
        <div
          className={`mb-4 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
            verificationStatus === "REJECTED"
              ? "border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300"
              : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
          }`}
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">
              {verificationStatus === "REJECTED"
                ? t.collector.rejectedBadge
                : t.collector.pendingBadge}
            </p>
            <p className="mt-0.5 leading-relaxed">
              {verificationStatus === "REJECTED"
                ? t.collector.rejectedNotice
                : t.collector.pendingNotice}
            </p>
          </div>
        </div>
      ) : null}

      {/* Feed Tab */}
      <div className={activeTab === "community" ? "space-y-3" : "hidden"}>
        {loading ? (
          <HeroLedgerSkeleton />
        ) : (
          <section className="rounded-3xl bg-hero-gradient p-4 text-white shadow-elevated">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-white/80">
                    {user?.collectorProfile?.businessName ?? user?.fullName}
                  </span>
                  {isVerified ? (
                    <ShieldCheck size={14} className="text-emerald-300" />
                  ) : null}
                </div>
                <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-white">
                  {rewardPoints.toLocaleString()} {t.rewards.pointsUnit}
                </p>
              </div>
              {assignedHub ? (
                <div className="rounded-2xl bg-black/20 px-3 py-2 text-right">
                  <p className="text-[10px] text-white/75">
                    {t.collector.assignedHubLabel}
                  </p>
                  <p className="text-xs font-bold text-white">
                    {assignedHub.name}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-black/15 p-2.5 text-center">
              <div>
                <p className="text-[10px] text-white/75">
                  {t.collector.pickupsTab}
                </p>
                <p className="font-mono text-xs font-extrabold tabular-nums">
                  {activePickups.length}
                </p>
              </div>
              <div className="border-x border-white/15">
                <p className="text-[10px] text-white/75">
                  {t.collector.hubDropoffTab}
                </p>
                <p className="font-mono text-xs font-extrabold tabular-nums text-amber-200">
                  {pendingHubDropoffs.length}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-white/75">
                  {t.collector.completedHubDrops}
                </p>
                <p className="font-mono text-xs font-extrabold tabular-nums">
                  {completedPickups.length}
                </p>
              </div>
            </div>
          </section>
        )}

        <MarketRatesStrip rates={rates} />

        <CommunityFeed
          rates={rates}
          refreshSignal={communityRefreshKey}
          onClaimSuccess={async () => {
            await loadData(false);
            setActiveTab("pickups");
          }}
        />
      </div>

      {/* Active Pickups Tab */}
      {activeTab === "pickups" ? (
        <div className="space-y-3">
          {loading ? (
            <ListingCardSkeleton />
          ) : activePickups.length === 0 ? (
            <EmptyState
              title={t.collector.noPickupsTitle}
              description={t.collector.noPickupsDesc}
              action={
                <Button onClick={() => setActiveTab("community")}>
                  {t.collector.nearbyTab}
                </Button>
              }
            />
          ) : (
            activePickups.map((post) => {
              const meta = WASTE_CATEGORY_META[post.category];
              const locMeta = getCategoryMeta(post.category, lang);
              return (
                <article
                  key={post.id}
                  className="rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: `${meta.swatchColor}16` }}
                      >
                        <WasteCategoryGlyph category={post.category} size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-ledger-secondary">
                          {locMeta.short} ·{" "}
                          <span className="font-mono font-bold text-ledger-ink">
                            {post.estimatedWeightKg} {t.common.kg}
                          </span>
                        </p>
                        <h3 className="truncate text-sm font-bold text-ledger-ink">
                          {post.title}
                        </h3>
                      </div>
                    </div>
                    <StatusBadge status={post.status} />
                  </div>

                  <p className="mt-2 flex items-center gap-1.5 text-xs text-ledger-secondary">
                    <MapPin size={13} className="shrink-0 text-ledger-muted" />
                    <span>{post.address}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-ledger-muted">
                    {getPickupWindowCompactLabel(post.pickupWindow, lang)} ·{" "}
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      +{post.estimatedCollectorPoints ?? 0} {t.rewards.pointsUnit}
                    </span>
                  </p>

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setChatPostId(post.id)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2 text-xs font-semibold text-ledger-ink"
                    >
                      <MessageCircle size={13} />
                      {t.chat.chatButton}
                      {(post.unreadChatCount ?? 0) > 0 ? (
                        <span className="rounded-full bg-ledger-forest px-1.5 font-mono text-[10px] font-bold text-white">
                          {post.unreadChatCount}
                        </span>
                      ) : null}
                    </button>

                    {post.seller?.phone ? (
                      <a
                        href={`tel:${post.seller.phone}`}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2 text-xs font-semibold text-ledger-ink"
                      >
                        <Phone size={13} />
                        {t.collector.callSeller}
                      </a>
                    ) : (
                      <div />
                    )}

                    {typeof post.lat === "number" && typeof post.lng === "number" ? (
                      <a
                        href={`https://maps.google.com/?q=${post.lat},${post.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2 text-xs font-semibold text-ledger-ink"
                      >
                        <Navigation size={13} />
                        {t.collector.directions}
                      </a>
                    ) : (
                      <div />
                    )}
                  </div>

                  <div className="mt-3 flex gap-2 border-t border-ledger-border pt-3">
                    {post.status === "COLLECTOR_ASSIGNED" ? (
                      <Button
                        variant="secondary"
                        className="flex-1"
                        onClick={() => void handleStartPickup(post.id)}
                      >
                        {t.collector.startPickup}
                      </Button>
                    ) : null}
                    <Button
                      className="flex-1"
                      onClick={() => {
                        setActualWeight(String(post.estimatedWeightKg));
                        setPickupOtp("");
                        setCompleteTarget(post);
                      }}
                    >
                      <CheckCircle2 size={15} />
                      {t.collector.completePickup}
                    </Button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : null}

      {/* Hub Drop-Offs Tab */}
      {activeTab === "hub" ? (
        <div className="space-y-4">
          {assignedHub ? (
            <section className="rounded-2xl border border-ledger-forest/25 bg-ledger-forest/5 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ledger-forest">
                    {t.collector.assignedHubLabel}
                  </p>
                  <h3 className="mt-0.5 text-sm font-extrabold text-ledger-ink">
                    {assignedHub.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-ledger-secondary">
                    {assignedHub.address}
                  </p>
                </div>
                {typeof assignedHub.lat === "number" &&
                typeof assignedHub.lng === "number" ? (
                  <a
                    href={`https://maps.google.com/?q=${assignedHub.lat},${assignedHub.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-ledger-forest px-3 text-xs font-bold text-white"
                  >
                    <Navigation size={13} />
                    {t.collector.directions}
                  </a>
                ) : null}
              </div>
            </section>
          ) : null}

          {pendingHubDropoffs.length === 0 ? (
            <EmptyState
              title={t.collector.noHubDropoffsTitle}
              description={t.collector.noHubDropoffsDesc}
            />
          ) : (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ledger-muted">
                {t.collector.awaitingHubVerify} ({pendingHubDropoffs.length})
              </h3>
              {pendingHubDropoffs.map((post) => (
                <article
                  key={post.id}
                  className="rounded-2xl border border-amber-500/30 bg-ledger-surface p-4 shadow-ledger"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-ledger-ink">
                        {post.title}
                      </h4>
                      <p className="mt-0.5 text-xs text-ledger-secondary">
                        {getCategoryMeta(post.category, lang).label} ·{" "}
                        <span className="font-mono font-bold text-ledger-ink">
                          {post.collectionRecord?.actualWeightKg ??
                            post.estimatedWeightKg}{" "}
                          {t.common.kg}
                        </span>
                      </p>
                    </div>
                    <StatusBadge status={post.status} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <span>{t.collector.hubDropoffBanner}</span>
                    <span className="font-mono font-extrabold">
                      +{post.estimatedCollectorPoints ?? 0}{" "}
                      {t.rewards.pointsUnit}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}

          {completedPickups.length > 0 ? (
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ledger-muted">
                {t.collector.completedHubDrops} ({completedPickups.length})
              </h3>
              {completedPickups.slice(0, 10).map((post) => {
                const hasRated = post.ratings.some(
                  (r) => r.fromUserId === user?.id,
                );
                return (
                  <div
                    key={post.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ledger-ink">
                        {post.title}
                      </p>
                      <p className="text-[11px] text-ledger-muted">
                        {post.collectionRecord?.hubVerifiedWeightKg ??
                          post.collectionRecord?.actualWeightKg}{" "}
                        kg
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        <Coins size={12} />+
                        {post.collectionRecord?.collectorPointsAwarded ?? 0}
                      </span>
                      {!hasRated ? (
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() =>
                            setRatingTarget({
                              postId: post.id,
                              name: post.seller?.fullName ?? t.roles.HOUSEHOLD,
                            })
                          }
                        >
                          <Star size={12} />
                        </Button>
                      ) : null}
                      <Button
                        size="small"
                        variant="ghost"
                        onClick={() =>
                          setDisputeTarget({
                            postId: post.id,
                            title: post.title,
                          })
                        }
                      >
                        <AlertTriangle size={12} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Rewards Tab */}
      {activeTab === "rewards" ? (
        <RewardsPanel onBalanceChange={setRewardPoints} />
      ) : null}

      {/* Profile Tab */}
      {activeTab === "profile" ? (
        <ProfileTab
          onRefresh={() => void loadData(true)}
          refreshing={refreshing}
        />
      ) : null}

      {/* Complete Doorstep Handover Sheet */}
      <BottomSheet
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title={t.collector.completeSheetTitle}
      >
        {completeTarget ? (
          <form onSubmit={handleCompleteHandover} className="space-y-4">
            <div className="rounded-2xl border border-ledger-border bg-ledger-recessed p-3 text-xs">
              <p className="font-bold text-ledger-ink">
                {completeTarget.title}
              </p>
              <p className="mt-0.5 text-ledger-muted">
                Est. {completeTarget.estimatedWeightKg} kg · Fixed ৳
                {completeTarget.estimatedRateBdt ?? 0}/kg
              </p>
            </div>

            <Field
              label={t.collector.actualWeightLabel}
              type="number"
              step="0.1"
              min="0.1"
              required
              placeholder={t.collector.actualWeightPlaceholder}
              value={actualWeight}
              onChange={(e) => setActualWeight(e.target.value)}
            />

            <Field
              label={t.collector.otpLabel}
              type="text"
              inputMode="numeric"
              maxLength={4}
              required
              placeholder={t.collector.otpPlaceholder}
              value={pickupOtp}
              onChange={(e) => setPickupOtp(e.target.value.replace(/\D/g, ""))}
            />

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setCompleteTarget(null)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={completing}>
                {completing
                  ? t.collector.completing
                  : t.collector.confirmCompletion}
              </Button>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      <BidChatSheet
        open={Boolean(chatPostId)}
        postId={chatPostId}
        onClose={() => setChatPostId(null)}
        onMessagesRead={() => void loadData(false)}
      />

      <RatingBottomSheet
        open={Boolean(ratingTarget)}
        postId={ratingTarget?.postId ?? null}
        targetName={ratingTarget?.name ?? ""}
        onClose={() => setRatingTarget(null)}
        onSubmitted={() => void loadData(false)}
      />

      <DisputeBottomSheet
        open={Boolean(disputeTarget)}
        postId={disputeTarget?.postId ?? null}
        postTitle={disputeTarget?.title ?? ""}
        onClose={() => setDisputeTarget(null)}
        onSubmitted={() => void loadData(false)}
      />
    </MobileAppShell>
  );
}
