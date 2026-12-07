"use client";

import {
  Award,
  ChevronRight,
  Coins,
  MessageCircle,
  Package,
  Phone,
  PlusCircle,
  Star,
  User as UserIcon,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  OtpHandoverPassCard,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { HeroLedgerSkeleton, ListingCardSkeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta, getPickupWindowCompactLabel } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type { MarketRateItem, WastePostItem } from "@/types/marketplace";

type HouseholdTab = "community" | "post" | "orders" | "rewards" | "profile";

interface HouseholdStats {
  totalRecycledKg: number;
  totalEarnedPoints: number;
  rewardPoints: number;
  activePostsCount: number;
}

export function HouseholdDashboard() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HouseholdTab>("community");
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);
  const [posts, setPosts] = useState<WastePostItem[]>([]);
  const [stats, setStats] = useState<HouseholdStats>({
    totalRecycledKg: 0,
    totalEarnedPoints: 0,
    rewardPoints: user?.rewardPoints ?? 0,
    activePostsCount: 0,
  });
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "OPEN" | "ACTIVE" | "COMPLETED"
  >("ALL");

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
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const postParam = params.get("post");
    if (
      tab === "orders" ||
      tab === "rewards" ||
      tab === "profile" ||
      tab === "community"
    ) {
      setActiveTab(tab);
    } else if (tab === "home") {
      setActiveTab("community");
    } else if (postParam) {
      setActiveTab("orders");
    }
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [postsRes, ratesRes] = await Promise.all([
        apiFetch<{ posts: WastePostItem[]; stats: HouseholdStats }>("/api/posts"),
        apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
      ]);
      if (postsRes.response.ok && postsRes.result.success && postsRes.result.data) {
        setPosts(postsRes.result.data.posts);
        setStats(postsRes.result.data.stats);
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
        event.type === "community:post_created" ||
        event.type === "community:post_updated" ||
        event.type === "community:post_deleted" ||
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

  const handleTabChange = (tab: HouseholdTab) => {
    if (tab === "post") {
      router.push("/dashboard/household/post");
      return;
    }
    setActiveTab(tab);
  };

  const activeOtpPosts = posts.filter(
    (p) =>
      (p.status === "COLLECTOR_ASSIGNED" ||
        p.status === "PICKUP_IN_PROGRESS") &&
      p.pickupOtp,
  );

  const filteredPosts = posts.filter((p) => {
    if (statusFilter === "OPEN") return p.status === "OPEN";
    if (statusFilter === "ACTIVE") {
      return (
        p.status === "COLLECTOR_ASSIGNED" ||
        p.status === "PICKUP_IN_PROGRESS" ||
        p.status === "COLLECTED"
      );
    }
    if (statusFilter === "COMPLETED") return p.status === "COMPLETED";
    return true;
  });

  const firstName = user?.fullName?.split(" ")[0] ?? "ReValue";

  return (
    <MobileAppShell<HouseholdTab>
      title={
        activeTab === "community"
          ? "ReValue"
          : activeTab === "orders"
            ? t.nav.pickups
            : activeTab === "rewards"
              ? t.rewards.tabTitle
              : t.nav.profile
      }
      subtitle={user?.area}
      onRefresh={() => {
        void loadData(true);
        if (activeTab === "community") {
          setCommunityRefreshKey((k) => k + 1);
        }
      }}
      refreshing={refreshing}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      tabs={[
        { id: "community", label: t.nav.community, icon: Users },
        { id: "post", label: t.nav.post, icon: PlusCircle },
        {
          id: "orders",
          label: t.nav.pickups,
          icon: Package,
          badge: stats.activePostsCount,
        },
        { id: "rewards", label: t.rewards.tabTitle.split(" ")[0], icon: Award },
        { id: "profile", label: t.nav.profile, icon: UserIcon },
      ]}
    >
      {user?.isSuspended ? (
        <div className="mb-4 rounded-2xl border border-ledger-crimson/35 bg-ledger-crimson/10 p-3.5 text-xs text-ledger-crimson">
          <p className="font-bold">Account suspended (read-only)</p>
          <p className="mt-0.5">
            Posting, liking, and commenting are disabled while your account is under review.
          </p>
        </div>
      ) : null}

      <div className={activeTab === "community" ? "space-y-3" : "hidden"}>
        {loading ? (
          <HeroLedgerSkeleton />
        ) : (
          <section
            aria-label="Summary"
            className="relative overflow-hidden rounded-3xl bg-hero-gradient p-4 text-white shadow-elevated"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-white/80">
                  {t.household.welcomeUser} {firstName}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-extrabold tracking-tight tabular-nums text-white">
                    {stats.rewardPoints.toLocaleString()} {t.rewards.pointsUnit}
                  </span>
                </div>
              </div>
              <Link
                href="/dashboard/household/post"
                onClick={() => void triggerHaptic("light")}
                className="eco-btn-shimmer inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-white px-3 text-xs font-bold text-emerald-950 shadow-soft transition active:scale-[0.98]"
              >
                <PlusCircle size={15} className="shrink-0" />{" "}
                {t.household.newPostBtn}
              </Link>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-black/15 p-2.5 text-center">
              <div>
                <p className="text-[10px] font-medium text-white/75">
                  {t.household.statsRewardPoints}
                </p>
                <p className="font-mono text-xs font-extrabold tabular-nums text-amber-200">
                  {stats.rewardPoints.toLocaleString()}
                </p>
              </div>
              <div className="border-x border-white/15">
                <p className="text-[10px] font-medium text-white/75">
                  {t.household.statsRecycledKg}
                </p>
                <p className="font-mono text-xs font-extrabold tabular-nums text-white">
                  {stats.totalRecycledKg} {t.common.kg}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium text-white/75">
                  {t.household.statsInProgress}
                </p>
                <p className="font-mono text-xs font-extrabold tabular-nums text-white">
                  {stats.activePostsCount}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("rewards")}
              className="mt-2.5 flex w-full items-center justify-between rounded-xl border border-white/15 bg-black/15 px-3 py-2 text-xs font-semibold text-white/95"
            >
              <span className="flex items-center gap-1.5">
                <Award size={14} className="text-amber-300" />
                {t.rewards.tabTitle}
              </span>
              <ChevronRight size={14} />
            </button>
          </section>
        )}

        {activeOtpPosts.length > 0 ? (
          <div className="space-y-3">
            {activeOtpPosts.map((post) => (
              <OtpHandoverPassCard
                key={post.id}
                postId={post.id}
                title={post.title}
                otp={post.pickupOtp ?? ""}
                buyerName={
                  post.assignedCollector?.businessName ??
                  post.assignedCollector?.fullName ??
                  t.roles.COLLECTOR
                }
                buyerVerified={
                  post.assignedCollector?.verificationStatus === "VERIFIED"
                }
                buyerPhone={post.assignedCollector?.phone}
                ratePerKg={post.estimatedRateBdt}
                onOpenChat={() => setChatPostId(post.id)}
                unreadChatCount={post.unreadChatCount ?? 0}
              />
            ))}
          </div>
        ) : null}

        <MarketRatesStrip rates={rates} />

        <section aria-label="Community marketplace feed">
          <CommunityFeed
            rates={rates}
            refreshSignal={communityRefreshKey}
            onPostCancelled={() => loadData(false)}
          />
        </section>
      </div>

      {activeTab === "orders" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-ledger-border bg-ledger-recessed p-1">
            {(
              [
                ["ALL", t.common.all],
                ["OPEN", t.common.open],
                ["ACTIVE", t.nav.pickups],
                ["COMPLETED", t.common.done],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  setStatusFilter(key);
                }}
                className={`min-h-[44px] rounded-xl px-1 text-center text-[11px] font-bold leading-tight transition sm:text-xs ${
                  statusFilter === key
                    ? "bg-ledger-surface text-ledger-ink shadow-sm"
                    : "text-ledger-secondary hover:text-ledger-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div>
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : filteredPosts.length === 0 ? (
            <EmptyState
              title={t.household.emptyPostsTitle}
              description={t.household.emptyPostsDesc}
              action={
                <Link
                  href="/dashboard/household/post"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-ledger-forest px-4 text-xs font-semibold text-ledger-forestInk"
                >
                  {t.household.newPostBtn}
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post) => {
                const hasRated = post.ratings.some(
                  (r) => r.fromUserId === user?.id,
                );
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
                            <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                              {post.estimatedWeightKg} {t.common.kg}
                            </span>
                          </p>
                          <h2 className="mt-0.5 break-words text-sm font-bold leading-snug text-ledger-ink">
                            {post.title}
                          </h2>
                        </div>
                      </div>
                      <StatusBadge status={post.status} />
                    </div>

                    <p className="mt-2 text-xs text-ledger-secondary">
                      {post.area} ·{" "}
                      {getPickupWindowCompactLabel(post.pickupWindow, lang)}
                    </p>

                    {post.pickupOtp &&
                    (post.status === "COLLECTOR_ASSIGNED" ||
                      post.status === "PICKUP_IN_PROGRESS") ? (
                      <div className="mt-3 flex items-center justify-between rounded-2xl border border-dashed border-ledger-border bg-ledger-recessed/70 px-3.5 py-2.5">
                        <span className="text-xs font-semibold text-ledger-secondary">
                          {t.household.pickupOtpTitle}
                        </span>
                        <span className="font-mono text-lg font-extrabold tracking-[0.22em] tabular-nums text-ledger-accentInk">
                          {post.pickupOtp}
                        </span>
                      </div>
                    ) : null}

                    {post.collectionRecord ? (
                      <div className="mt-3 flex items-center justify-between rounded-2xl border border-ledger-glassBorder bg-ledger-forest/5 px-3.5 py-2 font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                        <span>
                          {post.collectionRecord.actualWeightKg} {t.common.kg} ·
                          ৳{post.collectionRecord.totalValueBdt}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <Coins size={12} />+
                          {post.collectionRecord.householdPointsAwarded}{" "}
                          {t.rewards.pointsUnit}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-2.5 font-mono text-xs font-semibold tabular-nums text-ledger-ink">
                        {t.household.estimatedValueLabel}: ৳
                        {post.estimatedValueBdt ?? 0} ·{" "}
                        <span className="text-amber-600 dark:text-amber-400">
                          +{post.estimatedHouseholdPoints ?? 0}{" "}
                          {t.rewards.pointsUnit}
                        </span>
                      </p>
                    )}

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border/70 pt-3">
                      <div className="flex items-center gap-2">
                        {post.assignedCollector ? (
                          <button
                            type="button"
                            onClick={() => {
                              void triggerHaptic("light");
                              setChatPostId(post.id);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-glassBorder bg-ledger-forest/10 px-3 text-xs font-semibold text-ledger-accentInk transition active:scale-[0.98]"
                          >
                            <MessageCircle size={13} />
                            <span>{t.chat.chatButton}</span>
                            {(post.unreadChatCount ?? 0) > 0 ? (
                              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                                {(post.unreadChatCount ?? 0) > 9
                                  ? "9+"
                                  : post.unreadChatCount}
                              </span>
                            ) : null}
                          </button>
                        ) : null}

                        {(post.status === "COLLECTOR_ASSIGNED" ||
                          post.status === "PICKUP_IN_PROGRESS") &&
                        post.assignedCollector?.phone ? (
                          <a
                            href={`tel:${post.assignedCollector.phone}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink"
                          >
                            <Phone size={13} /> {t.household.callBuyer}
                          </a>
                        ) : null}

                        {(post.status === "COLLECTED" ||
                          post.status === "COMPLETED") &&
                        post.assignedCollector &&
                        !hasRated ? (
                          <Button
                            size="small"
                            onClick={() =>
                              setRatingTarget({
                                postId: post.id,
                                name:
                                  post.assignedCollector?.businessName ??
                                  post.assignedCollector?.fullName ??
                                  t.roles.COLLECTOR,
                              })
                            }
                          >
                            <Star size={13} /> {t.household.rateCollector}
                          </Button>
                        ) : null}

                        {post.assignedCollector ? (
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
                            {t.household.reportDispute}
                          </Button>
                        ) : null}
                      </div>

                      <Link
                        href={`/dashboard/household/posts/${post.id}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-bold text-ledger-ink transition active:scale-[0.98]"
                      >
                        {t.common.details}
                        <ChevronRight size={14} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "rewards" ? (
        <RewardsPanel
          onBalanceChange={(nextPoints) =>
            setStats((prev) => ({ ...prev, rewardPoints: nextPoints }))
          }
        />
      ) : null}

      {activeTab === "profile" ? (
        <ProfileTab
          onRefresh={() => void loadData(true)}
          refreshing={refreshing}
        />
      ) : null}

      <RatingBottomSheet
        open={Boolean(ratingTarget)}
        postId={ratingTarget?.postId ?? null}
        targetName={ratingTarget?.name ?? ""}
        onClose={() => setRatingTarget(null)}
        onSubmitted={() => loadData()}
      />

      <DisputeBottomSheet
        open={Boolean(disputeTarget)}
        postId={disputeTarget?.postId ?? null}
        postTitle={disputeTarget?.title ?? ""}
        onClose={() => setDisputeTarget(null)}
        onSubmitted={() => loadData()}
      />

      <BidChatSheet
        open={Boolean(chatPostId)}
        postId={chatPostId}
        onClose={() => setChatPostId(null)}
        onMessagesRead={() => void loadData(false)}
      />
    </MobileAppShell>
  );
}
