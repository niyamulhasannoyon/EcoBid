"use client";

import {
  ChevronRight,
  Home,
  Package,
  Phone,
  PlusCircle,
  Star,
  User as UserIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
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

type HouseholdTab = "home" | "post" | "orders" | "profile";

interface HouseholdStats {
  totalRecycledKg: number;
  totalEarnedBdt: number;
  activePostsCount: number;
  pendingBidsCount: number;
}

export function HouseholdDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HouseholdTab>("home");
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
    if (tab === "orders" || tab === "profile" || tab === "home") {
      setActiveTab(tab);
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

  const activePosts = posts.filter((p) =>
    ["OPEN", "BID_ACCEPTED", "PICKUP_IN_PROGRESS"].includes(p.status),
  );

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
        activeTab === "home"
          ? "EcoBid"
          : activeTab === "orders"
            ? "Orders"
            : "Profile"
      }
      subtitle={user?.area}
      roleBadge="Household"
      onRefresh={() => void loadData(true)}
      refreshing={refreshing}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      tabs={[
        { id: "home", label: "Home", icon: Home },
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
      {activeTab === "home" ? (
        <div className="space-y-6">
          {loading ? (
            <HeroLedgerSkeleton />
          ) : (
            <section
              aria-label="Summary"
              className="relative overflow-hidden rounded-3xl bg-hero-gradient p-5 text-white shadow-elevated"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 70%)",
                }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-white/85">
                  Hi, {firstName}
                </p>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                  Scrap Ledger
                </span>
              </div>

              <div className="relative z-10 mt-3">
                <p className="text-[11px] font-medium text-white/75">
                  Total Earned
                </p>
                <p className="mt-0.5 font-mono text-3xl font-extrabold tracking-tight tabular-nums text-white">
                  ৳{stats.totalEarnedBdt}
                </p>
              </div>

              <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-white/15 bg-black/15 p-3">
                <div>
                  <p className="text-[11px] text-white/75">Recycled</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                    {stats.totalRecycledKg} kg
                  </p>
                </div>
                <div className="border-l border-white/15 pl-3">
                  <p className="text-[11px] text-white/75">Active posts</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-emerald-200">
                    {stats.activePostsCount}
                  </p>
                </div>
              </div>

              <div className="relative z-10 mt-4">
                <Link
                  href="/dashboard/household/post"
                  onClick={() => void triggerHaptic("light")}
                  className="eco-btn-shimmer flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-emerald-950 shadow-soft transition active:scale-[0.98]"
                >
                  <PlusCircle size={17} /> Post recyclables
                </Link>
              </div>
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
            <div className="mb-2.5 flex items-center justify-between px-0.5">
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
                    className="flex w-[126px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-xl"
                        style={{ backgroundColor: `${meta.swatchColor}16` }}
                      >
                        <WasteCategoryGlyph category={rate.category} size={16} />
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: meta.swatchColor }}
                      />
                    </div>
                    <p className="mt-2 text-xs font-bold text-ledger-ink">
                      {meta.shortLabel}
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                      ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ledger-secondary">
                Active posts ({activePosts.length})
              </h2>
              {posts.length > activePosts.length ? (
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic("light");
                    setActiveTab("orders");
                  }}
                  className="text-xs font-bold text-ledger-accentInk"
                >
                  All orders
                </button>
              ) : null}
            </div>

            {loading ? (
              <div>
                <ListingCardSkeleton />
                <ListingCardSkeleton />
              </div>
            ) : activePosts.length === 0 ? (
              <EmptyState
                title="No active posts"
                description="List sorted recyclables to get per-kg offers from nearby buyers."
              />
            ) : (
              <div className="space-y-2.5">
                {activePosts.map((post) => {
                  const pendingBids = post.bids.filter(
                    (b) => b.status === "PENDING",
                  );
                  const topBid = pendingBids[0] ?? post.acceptedBid;
                  const meta = WASTE_CATEGORY_META[post.category];
                  return (
                    <Link
                      key={post.id}
                      href={`/dashboard/household/posts/${post.id}`}
                      onClick={() => void triggerHaptic("light")}
                      className="block rounded-2xl border border-ledger-border bg-ledger-surface p-3.5 shadow-ledger transition active:scale-[0.99]"
                    >
                      <div className="flex items-start justify-between gap-3">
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
                            <h3 className="mt-0.5 truncate text-sm font-bold text-ledger-ink">
                              {post.title}
                            </h3>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          {post.status === "OPEN" ? (
                            <span className="inline-flex rounded-full border border-ledger-border bg-ledger-recessed px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-ledger-ink">
                              {pendingBids.length}{" "}
                              {pendingBids.length === 1 ? "bid" : "bids"}
                            </span>
                          ) : (
                            <StatusBadge status={post.status} />
                          )}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-ledger-border/70 pt-2.5 text-xs text-ledger-secondary">
                        <span>{post.pickupWindow}</span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-ledger-accentInk">
                          {topBid ? (
                            `৳${topBid.pricePerKg}/kg`
                          ) : (
                            <span className="font-sans font-normal text-ledger-muted">
                              No bids yet
                            </span>
                          )}
                          <ChevronRight size={14} className="text-ledger-muted" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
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
