"use client";

import {
  ChevronRight,
  Home,
  KeyRound,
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
import { MobileAppShell } from "@/components/mobile/app-shell";
import {
  DisputeBottomSheet,
  OtpHandoverPassCard,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

  return (
    <MobileAppShell<HouseholdTab>
      title={
        activeTab === "home"
          ? "EcoBid"
          : activeTab === "orders"
            ? "My Orders"
            : "Profile"
      }
      subtitle={user?.area ?? "Household Seller"}
      roleBadge="Seller"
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
        <div className="space-y-4">
          {loading ? (
            <HeroLedgerSkeleton />
          ) : (
            <section
              aria-label="Household ledger summary"
              className="relative overflow-hidden rounded-2xl border border-[#0F3F22] bg-[#14532D] p-5 text-[#FAF9F6] shadow-ledger"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FAF9F6]/75">
                  Household Scrap Ledger
                </span>
                <span className="rounded-md border border-[#F59E0B]/40 bg-[#B45309]/30 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#FDE68A]">
                  {stats.activePostsCount} Active
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-xs text-[#FAF9F6]/80">Total Earned</p>
                  <p className="mt-0.5 font-mono text-3xl font-bold tracking-tight tabular-nums text-[#FAF9F6]">
                    ৳{stats.totalEarnedBdt}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#FAF9F6]/80">Recycled</p>
                  <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#FCD34D]">
                    {stats.totalRecycledKg}{" "}
                    <span className="text-xs font-medium text-[#FAF9F6]/80">
                      kg
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#FAF9F6]/20 pt-3 text-xs">
                <span className="text-[#FAF9F6]/80">
                  {stats.pendingBidsCount > 0
                    ? `${stats.pendingBidsCount} open buyer bid${stats.pendingBidsCount === 1 ? "" : "s"} awaiting review`
                    : "Post sorted recyclables to receive local offers"}
                </span>
                <Link
                  href="/dashboard/household/post"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] transition active:scale-[0.97]"
                >
                  <PlusCircle size={13} /> New Post
                </Link>
              </div>
            </section>
          )}

          {activeOtpPosts.map((post) => (
            <OtpHandoverPassCard
              key={post.id}
              postId={post.id}
              title={post.title}
              otp={post.pickupOtp ?? ""}
              buyerName={
                post.acceptedBid?.recycler?.businessName ??
                post.acceptedBid?.recycler?.fullName ??
                "Verified Buyer"
              }
              buyerVerified={
                post.acceptedBid?.recycler?.verificationStatus === "VERIFIED"
              }
              buyerPhone={post.acceptedBid?.recycler?.phone}
              ratePerKg={post.acceptedBid?.pricePerKg}
              eta={post.acceptedBid?.pickupEta}
            />
          ))}

          <Link
            href="/dashboard/household/post"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-ledger-forest bg-ledger-forest px-4 text-sm font-semibold text-ledger-forestInk transition active:scale-[0.98] hover:bg-ledger-forestHover"
          >
            <PlusCircle size={17} /> Post Recyclables for Bids
          </Link>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-ledger-border bg-ledger-recessed/60 px-3.5 py-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ledger-ink">
                Today&apos;s Market Rates
              </h2>
              <span className="font-mono text-[11px] font-medium text-ledger-muted">
                BDT / kg
              </span>
            </div>
            <div className="divide-y divide-ledger-border">
              {rates.map((rate) => {
                const meta = WASTE_CATEGORY_META[rate.category];
                return (
                  <div
                    key={rate.category}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.swatchColor }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ledger-ink">
                          {meta.label}
                        </p>
                        <p className="truncate text-[11px] text-ledger-muted">
                          {meta.examples}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-ledger-forest">
                      ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
                Active Posts ({activePosts.length})
              </h2>
              {posts.length > activePosts.length ? (
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="text-xs font-semibold text-ledger-forest"
                >
                  View all orders
                </button>
              ) : null}
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <ListingCardSkeleton />
                <ListingCardSkeleton />
              </div>
            ) : activePosts.length === 0 ? (
              <EmptyState
                variant="scale"
                title="No active waste posts"
                description="Tap Post below to list sorted recyclables and compare offers from nearby buyers."
              />
            ) : (
              activePosts.map((post, idx) => {
                const pendingBids = post.bids.filter(
                  (b) => b.status === "PENDING",
                );
                const topBid = pendingBids[0] ?? post.acceptedBid;
                const meta = WASTE_CATEGORY_META[post.category];
                return (
                  <Link
                    key={post.id}
                    href={`/dashboard/household/posts/${post.id}`}
                    style={
                      idx < 6
                        ? { animationDelay: `${idx * 35}ms` }
                        : undefined
                    }
                    className="eco-fade-up block rounded-xl border border-ledger-border bg-ledger-surface p-3.5 shadow-ledger transition active:scale-[0.99] hover:border-ledger-forest/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: meta.swatchColor }}
                          />
                          <span className="text-[11px] font-semibold text-ledger-secondary">
                            {meta.shortLabel}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-ledger-muted">
                            {post.estimatedWeightKg} kg
                          </span>
                        </div>
                        <h3 className="mt-1 truncate text-sm font-bold text-ledger-ink">
                          {post.title}
                        </h3>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {post.status === "OPEN" ? (
                          <span className="rounded-md border border-ledger-ochre/35 bg-ledger-ochre/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-ledger-ochre">
                            {pendingBids.length}{" "}
                            {pendingBids.length === 1 ? "bid" : "bids"}
                          </span>
                        ) : (
                          <StatusBadge status={post.status} />
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-ledger-border pt-2.5 text-xs text-ledger-secondary">
                      <span>{post.pickupWindow}</span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-ledger-ink">
                        {topBid ? (
                          <span className="text-ledger-forest">
                            Top ৳{topBid.pricePerKg}/kg
                          </span>
                        ) : (
                          <span className="text-ledger-muted">Awaiting bids</span>
                        )}
                        <ChevronRight size={14} className="text-ledger-muted" />
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {activeTab === "orders" ? (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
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
                onClick={() => setStatusFilter(key)}
                className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition active:scale-[0.98] ${
                  statusFilter === key
                    ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                    : "border-ledger-border bg-ledger-surface text-ledger-secondary shadow-ledger"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : filteredPosts.length === 0 ? (
            <EmptyState
              variant="ledger"
              title="No orders found"
              description="Post your sorted plastics, paper, metal, or e-waste to receive competitive bids."
              action={
                <Link
                  href="/dashboard/household/post"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-ledger-forest bg-ledger-forest px-4 text-xs font-semibold text-ledger-forestInk"
                >
                  Create Waste Post
                </Link>
              }
            />
          ) : (
            filteredPosts.map((post) => {
              const pendingBids = post.bids.filter(
                (b) => b.status === "PENDING",
              );
              const topBid = pendingBids[0] ?? post.acceptedBid;
              const hasRated = post.ratings.some(
                (r) => r.fromUserId === user?.id,
              );
              const meta = WASTE_CATEGORY_META[post.category];

              return (
                <Card key={post.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.swatchColor }}
                        />
                        <span className="text-[11px] font-semibold text-ledger-secondary">
                          {meta.shortLabel}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ledger-muted">
                          {post.estimatedWeightKg} kg
                        </span>
                      </div>
                      <h2 className="mt-1 truncate text-sm font-bold text-ledger-ink">
                        {post.title}
                      </h2>
                    </div>
                    <StatusBadge status={post.status} />
                  </div>

                  <p className="mt-1.5 text-xs text-ledger-secondary">
                    {post.area} · {post.pickupWindow}
                  </p>

                  {post.pickupOtp &&
                  (post.status === "BID_ACCEPTED" ||
                    post.status === "PICKUP_IN_PROGRESS") ? (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-dashed border-ledger-forest/45 bg-ledger-recessed/70 px-3 py-2.5">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-ledger-secondary">
                        <KeyRound size={14} className="text-ledger-forest" />{" "}
                        Pickup OTP
                      </span>
                      <span className="font-mono text-lg font-bold tracking-[0.2em] tabular-nums text-ledger-forest">
                        {post.pickupOtp}
                      </span>
                    </div>
                  ) : null}

                  {post.transaction ? (
                    <p className="mt-2 font-mono text-xs font-semibold tabular-nums text-ledger-forest">
                      Paid ৳{post.transaction.totalAmountBdt} (
                      {post.transaction.actualWeightKg} kg ·{" "}
                      {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]})
                    </p>
                  ) : topBid ? (
                    <p className="mt-2 font-mono text-xs tabular-nums text-ledger-ink">
                      Top offer:{" "}
                      <span className="font-bold text-ledger-ochre">
                        ৳{topBid.pricePerKg}/kg
                      </span>{" "}
                      <span className="text-ledger-muted">
                        ({pendingBids.length}{" "}
                        {pendingBids.length === 1 ? "bid" : "bids"})
                      </span>
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-ledger-muted">
                      Waiting for bids
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border pt-3">
                    <div className="flex items-center gap-2">
                      {(post.status === "BID_ACCEPTED" ||
                        post.status === "PICKUP_IN_PROGRESS") &&
                      post.acceptedBid?.recycler?.phone ? (
                        <a
                          href={`tel:${post.acceptedBid.recycler.phone}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-ledger-forest/35 bg-ledger-forest/10 px-3 text-xs font-semibold text-ledger-forest"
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
                                "Recycler",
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
                          Dispute
                        </Button>
                      ) : null}
                    </div>

                    <Link
                      href={`/dashboard/household/posts/${post.id}`}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 text-xs font-semibold text-ledger-ink transition active:scale-[0.98]"
                    >
                      {post.status === "OPEN" ? "Compare Bids" : "Details"}
                      <ChevronRight size={14} />
                    </Link>
                  </div>
                </Card>
              );
            })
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
