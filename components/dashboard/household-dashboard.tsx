"use client";

import {
  ChevronRight,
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
import { CommunityFeed } from "@/components/community/CommunityFeed";
import { NotificationBell } from "@/components/community/NotificationBell";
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
import {
  HeroLedgerSkeleton,
  ListingCardSkeleton,
} from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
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
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HouseholdTab>("community");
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

  useForegroundPolling(() => loadData(false), 15_000, activeTab !== "profile");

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

  const firstName = user?.fullName?.split(" ")[0] ?? "EcoBid";

  return (
    <MobileAppShell<HouseholdTab>
      title={
        activeTab === "community"
          ? "Community"
          : activeTab === "orders"
            ? "Orders"
            : "Profile"
      }
      subtitle={user?.area}
      roleBadge="Household"
      headerRight={<NotificationBell />}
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
        { id: "community", label: "Community", icon: Users },
        { id: "post", label: "Post", icon: PlusCircle },
        {
          id: "orders",
          label: "Orders",
          icon: Package,
          badge: stats.pendingBidsCount,
        },
        { id: "profile", label: "Profile", icon: UserIcon },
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

      {activeTab === "community" ? (
        <div className="space-y-5">
          {loading ? (
            <HeroLedgerSkeleton />
          ) : (
            <section
              aria-label="Summary"
              className="relative overflow-hidden rounded-3xl bg-hero-gradient p-4 text-white shadow-elevated"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-white/80">
                    Hi, {firstName} · Scrap Ledger
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-white">
                    ৳{stats.totalEarnedBdt}{" "}
                    <span className="text-xs font-semibold text-emerald-200">
                      ({stats.totalRecycledKg} kg)
                    </span>
                  </p>
                </div>
                <Link
                  href="/dashboard/household/post"
                  onClick={() => void triggerHaptic("light")}
                  className="eco-btn-shimmer inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-bold text-emerald-950 shadow-soft transition active:scale-[0.98]"
                >
                  <PlusCircle size={15} /> Post scrap
                </Link>
              </div>
              {stats.activePostsCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/15 bg-black/15 px-3 py-2 text-xs font-semibold text-white/95"
                >
                  <span>
                    {stats.activePostsCount} active{" "}
                    {stats.activePostsCount === 1 ? "post" : "posts"} ·{" "}
                    {stats.pendingBidsCount} pending{" "}
                    {stats.pendingBidsCount === 1 ? "bid" : "bids"}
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
                />
              ))}
            </div>
          ) : null}

          <section>
            <div className="mb-2 flex items-center justify-between px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ledger-secondary">
                Today&apos;s rates
              </h2>
              <span className="font-mono text-[11px] font-semibold text-ledger-muted">
                BDT / kg
              </span>
            </div>
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1">
              {rates.map((rate) => {
                const meta = WASTE_CATEGORY_META[rate.category];
                return (
                  <div
                    key={rate.category}
                    className="flex w-[122px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-ledger-border bg-ledger-surface p-2.5 shadow-ledger"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-xl"
                        style={{ backgroundColor: `${meta.swatchColor}16` }}
                      >
                        <WasteCategoryGlyph category={rate.category} size={14} />
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: meta.swatchColor }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] font-bold text-ledger-ink">
                      {meta.shortLabel}
                    </p>
                    <p className="font-mono text-[11px] font-bold tabular-nums text-ledger-accentInk">
                      ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Community marketplace feed">
            <CommunityFeed
              rates={rates}
              refreshSignal={communityRefreshKey}
              onPostCancelled={() => loadData(false)}
            />
          </section>
        </div>
      ) : null}

      {activeTab === "orders" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-ledger-border bg-ledger-recessed p-1">
            {(
              [
                ["ALL", "All"],
                ["OPEN", "Open"],
                ["ACTIVE", "Pickup"],
                ["COMPLETED", "Done"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  setStatusFilter(key);
                }}
                className={`min-h-[38px] rounded-xl px-2 text-xs font-bold transition ${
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
              title="No orders"
              description="Post sorted recyclables to receive offers from nearby buyers."
              action={
                <Link
                  href="/dashboard/household/post"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-ledger-forest px-4 text-xs font-semibold text-ledger-forestInk"
                >
                  Post recyclables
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
                const hasRated = post.ratings.some(
                  (r) => r.fromUserId === user?.id,
                );
                const meta = WASTE_CATEGORY_META[post.category];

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
                            {meta.shortLabel} ·{" "}
                            <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                              {post.estimatedWeightKg} kg
                            </span>
                          </p>
                          <h2 className="mt-0.5 truncate text-sm font-bold text-ledger-ink">
                            {post.title}
                          </h2>
                        </div>
                      </div>
                      <StatusBadge status={post.status} />
                    </div>

                    <p className="mt-2 text-xs text-ledger-secondary">
                      {post.area} · {post.pickupWindow}
                    </p>

                    {post.pickupOtp &&
                    (post.status === "BID_ACCEPTED" ||
                      post.status === "PICKUP_IN_PROGRESS") ? (
                      <div className="mt-3 flex items-center justify-between rounded-2xl border border-dashed border-ledger-border bg-ledger-recessed/70 px-3.5 py-2.5">
                        <span className="text-xs font-semibold text-ledger-secondary">
                          Pickup OTP
                        </span>
                        <span className="font-mono text-lg font-extrabold tracking-[0.22em] tabular-nums text-ledger-accentInk">
                          {post.pickupOtp}
                        </span>
                      </div>
                    ) : null}

                    {post.transaction ? (
                      <div className="mt-3 flex items-center justify-between rounded-2xl border border-ledger-glassBorder bg-ledger-forest/5 px-3.5 py-2 font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                        <span>
                          Paid ৳{post.transaction.totalAmountBdt} ·{" "}
                          {post.transaction.actualWeightKg} kg
                        </span>
                        <span className="font-sans text-[11px]">
                          {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]}
                        </span>
                      </div>
                    ) : topBid ? (
                      <p className="mt-2.5 font-mono text-xs font-semibold tabular-nums text-ledger-ink">
                        Top offer ৳{topBid.pricePerKg}/kg{" "}
                        <span className="font-sans font-normal text-ledger-muted">
                          ({pendingBids.length}{" "}
                          {pendingBids.length === 1 ? "bid" : "bids"})
                        </span>
                      </p>
                    ) : (
                      <p className="mt-2.5 text-xs text-ledger-muted">
                        No bids yet
                      </p>
                    )}

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border/70 pt-3">
                      <div className="flex items-center gap-2">
                        {(post.status === "BID_ACCEPTED" ||
                          post.status === "PICKUP_IN_PROGRESS") &&
                        post.acceptedBid?.recycler?.phone ? (
                          <a
                            href={`tel:${post.acceptedBid.recycler.phone}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink"
                          >
                            <Phone size={13} /> Call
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
                                  "Buyer",
                              })
                            }
                          >
                            <Star size={13} /> Rate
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
                            Report
                          </Button>
                        ) : null}
                      </div>

                      <Link
                        href={`/dashboard/household/posts/${post.id}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-bold text-ledger-ink transition active:scale-[0.98]"
                      >
                        {post.status === "OPEN" ? "Bids" : "Details"}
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

      {activeTab === "profile" ? <ProfileTab /> : null}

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
    </MobileAppShell>
  );
}
