"use client";

import {
  ChevronRight,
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
import { useLanguage } from "@/components/i18n/language-provider";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { MobileAppShell } from "@/components/mobile/app-shell";
import {
  DisputeBottomSheet,
  OtpHandoverPassCard,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
  useProfileTabReturnEffect,
} from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  HeroLedgerSkeleton,
  ListingCardSkeleton,
} from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import {
  getCategoryMeta,
  getPaymentMethodLabel,
  getPickupWindowCompactLabel,
} from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type { MarketRateItem, WastePostItem } from "@/types/marketplace";

type HouseholdTab = "community" | "post" | "orders" | "profile";

interface HouseholdStats {
  totalRecycledKg: number;
  totalEarnedBdt: number;
  activePostsCount: number;
  pendingBidsCount: number;
}

export function HouseholdDashboard() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HouseholdTab>("community");
  const openProfileTab = useCallback(() => setActiveTab("profile"), []);
  useProfileTabReturnEffect(openProfileTab);
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);
  const [posts, setPosts] = useState<WastePostItem[]>([]);
  const [stats, setStats] = useState<HouseholdStats>({
    totalRecycledKg: 0,
    totalEarnedBdt: 0,
    activePostsCount: 0,
    pendingBidsCount: 0,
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
  const [chatBidId, setChatBidId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab === "orders" || tab === "profile" || tab === "community") {
      setActiveTab(tab);
    } else if (tab === "home") {
      setActiveTab("community");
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
        event.type === "marketplace:bid_created" ||
        event.type === "marketplace:bid_accepted" ||
        event.type === "marketplace:pickup_updated" ||
        event.type === "marketplace:bid_message" ||
        event.type === "marketplace:bid_messages_read"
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
      (p.status === "BID_ACCEPTED" || p.status === "PICKUP_IN_PROGRESS") &&
      p.pickupOtp,
  );

  const filteredPosts = posts.filter((p) => {
    if (statusFilter === "OPEN") return p.status === "OPEN";
    if (statusFilter === "ACTIVE")
      return p.status === "BID_ACCEPTED" || p.status === "PICKUP_IN_PROGRESS";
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
          badge: stats.pendingBidsCount,
        },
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
                <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-white">
                  ৳{stats.totalEarnedBdt}{" "}
                  <span className="text-xs font-semibold text-emerald-200">
                    ({stats.totalRecycledKg} {t.common.kg})
                  </span>
                </p>
              </div>
              <Link
                href="/dashboard/household/post"
                onClick={() => void triggerHaptic("light")}
                className="eco-btn-shimmer inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-white px-3 text-xs font-bold text-emerald-950 shadow-soft transition active:scale-[0.98]"
              >
                <PlusCircle size={15} className="shrink-0" /> {t.household.newPostBtn}
              </Link>
            </div>
            {stats.activePostsCount > 0 ? (
              <button
                type="button"
                onClick={() => setActiveTab("orders")}
                className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/15 bg-black/15 px-3 py-2 text-xs font-semibold text-white/95"
              >
                <span>
                  {lang === "bn"
                    ? `${stats.activePostsCount}টি সক্রিয় পোস্ট · ${stats.pendingBidsCount}টি নতুন অফার`
                    : `${stats.activePostsCount} active ${
                        stats.activePostsCount === 1 ? "post" : "posts"
                      } · ${stats.pendingBidsCount} pending ${
                        stats.pendingBidsCount === 1 ? "bid" : "bids"
                      }`}
                </span>
                <ChevronRight size={14} />
              </button>
            ) : null}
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
                  post.acceptedBid?.recycler?.businessName ??
                  post.acceptedBid?.recycler?.fullName ??
                  "Verified buyer"
                }
                buyerVerified={
                  post.acceptedBid?.recycler?.verificationStatus === "VERIFIED"
                }
                buyerPhone={post.acceptedBid?.recycler?.phone}
                ratePerKg={post.acceptedBid?.pricePerKg}
                eta={post.acceptedBid?.pickupEta}
                onOpenChat={
                  post.acceptedBid
                    ? () => setChatBidId(post.acceptedBid!.id)
                    : undefined
                }
                unreadChatCount={post.acceptedBid?.unreadChatCount ?? 0}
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
                const pendingBids = post.bids.filter(
                  (b) => b.status === "PENDING",
                );
                const topBid = pendingBids[0] ?? post.acceptedBid;
                const postUnreadChatCount = post.bids.reduce(
                  (sum, b) => sum + (b.unreadChatCount ?? 0),
                  0,
                );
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
                      {post.area} · {getPickupWindowCompactLabel(post.pickupWindow, lang)}
                    </p>

                    {post.pickupOtp &&
                    (post.status === "BID_ACCEPTED" ||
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

                    {post.transaction ? (
                      <div className="mt-3 flex items-center justify-between rounded-2xl border border-ledger-glassBorder bg-ledger-forest/5 px-3.5 py-2 font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                        <span>
                          {lang === "bn" ? "প্রাপ্ত" : "Paid"} ৳
                          {post.transaction.totalAmountBdt} ·{" "}
                          {post.transaction.actualWeightKg} {t.common.kg}
                        </span>
                        <span className="font-sans text-[11px]">
                          {getPaymentMethodLabel(
                            post.transaction.paymentMethod,
                            lang,
                          )}
                        </span>
                      </div>
                    ) : topBid ? (
                      <p className="mt-2.5 font-mono text-xs font-semibold tabular-nums text-ledger-ink">
                        {t.household.highestBid} ৳{topBid.pricePerKg}
                        {t.common.perKg}{" "}
                        <span className="font-sans font-normal text-ledger-muted">
                          ({pendingBids.length} {t.household.bidsCount})
                        </span>
                      </p>
                    ) : (
                      <p className="mt-2.5 text-xs text-ledger-muted">
                        {t.household.noBidsYet}
                      </p>
                    )}

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border/70 pt-3">
                      <div className="flex items-center gap-2">
                        {post.acceptedBid ? (
                          <button
                            type="button"
                            onClick={() => {
                              void triggerHaptic("light");
                              setChatBidId(post.acceptedBid!.id);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-glassBorder bg-ledger-forest/10 px-3 text-xs font-semibold text-ledger-accentInk transition active:scale-[0.98]"
                          >
                            <MessageCircle size={13} />
                            <span>{t.chat.chatButton}</span>
                            {(post.acceptedBid.unreadChatCount ?? 0) > 0 ? (
                              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                                {(post.acceptedBid.unreadChatCount ?? 0) > 9
                                  ? "9+"
                                  : post.acceptedBid.unreadChatCount}
                              </span>
                            ) : null}
                          </button>
                        ) : null}

                        {(post.status === "BID_ACCEPTED" ||
                          post.status === "PICKUP_IN_PROGRESS") &&
                        post.acceptedBid?.recycler?.phone ? (
                          <a
                            href={`tel:${post.acceptedBid.recycler.phone}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink"
                          >
                            <Phone size={13} /> {t.household.callBuyer}
                          </a>
                        ) : null}

                        {post.status === "COMPLETED" &&
                        post.acceptedBid &&
                        !hasRated ? (
                          <Button
                            size="small"
                            onClick={() =>
                              setRatingTarget({
                                postId: post.id,
                                name:
                                  post.acceptedBid?.recycler?.businessName ??
                                  post.acceptedBid?.recycler?.fullName ??
                                  t.roles.RECYCLER,
                              })
                            }
                          >
                            <Star size={13} /> {t.household.rateRecycler}
                          </Button>
                        ) : null}

                        {post.status === "BID_ACCEPTED" ||
                        post.status === "PICKUP_IN_PROGRESS" ||
                        post.status === "COMPLETED" ? (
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
                        {post.status === "OPEN"
                          ? lang === "bn"
                            ? "অফার দেখুন"
                            : "Bids"
                          : t.common.details}
                        {postUnreadChatCount > 0 && !post.acceptedBid ? (
                          <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                            {postUnreadChatCount > 9 ? "9+" : postUnreadChatCount}
                          </span>
                        ) : null}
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
        open={Boolean(chatBidId)}
        bidId={chatBidId}
        onClose={() => setChatBidId(null)}
        onMessagesRead={() => void loadData(false)}
        onOfferAccepted={() => loadData(false)}
      />
    </MobileAppShell>
  );
}
