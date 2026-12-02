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
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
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
          <div className="grid grid-cols-3 gap-2">
            <Card className="p-3">
              <p className="text-[11px] text-[#A1A1AA]">Recycled</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#FAFAFA]">
                {stats.totalRecycledKg}
                <span className="ml-0.5 text-xs font-normal text-[#A1A1AA]">
                  kg
                </span>
              </p>
            </Card>
            <Card className="p-3">
              <p className="text-[11px] text-[#A1A1AA]">Earned</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#10B981]">
                ৳{stats.totalEarnedBdt}
              </p>
            </Card>
            <Card className="p-3">
              <p className="text-[11px] text-[#A1A1AA]">Active Posts</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#FAFAFA]">
                {stats.activePostsCount}
              </p>
            </Card>
          </div>

          {activeOtpPosts.map((post) => (
            <Card
              key={post.id}
              className="border-[#10B981]/50 bg-[#121215] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#10B981]">
                    Pickup Scheduled · Share OTP after weighing
                  </p>
                  <h2 className="mt-1 truncate text-sm font-semibold text-[#FAFAFA]">
                    {post.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">
                    Buyer:{" "}
                    {post.acceptedBid?.recycler?.businessName ??
                      post.acceptedBid?.recycler?.fullName}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl border border-[#10B981]/40 bg-[#09090B] px-3 py-2 text-center">
                  <span className="block text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                    OTP
                  </span>
                  <span className="font-mono text-lg font-bold tracking-widest tabular-nums text-[#10B981]">
                    {post.pickupOtp}
                  </span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {post.acceptedBid?.recycler?.phone ? (
                  <a
                    href={`tel:${post.acceptedBid.recycler.phone}`}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#10B981] bg-[#10B981] px-3 text-xs font-semibold text-[#09090B] transition active:scale-[0.98]"
                  >
                    <Phone size={14} /> Call Buyer
                  </a>
                ) : null}
                <Link
                  href={`/dashboard/household/posts/${post.id}`}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#27272A] bg-[#1A1A1F] px-3 text-xs font-medium text-[#FAFAFA] transition active:scale-[0.98] ${
                    post.acceptedBid?.recycler?.phone ? "" : "col-span-2"
                  }`}
                >
                  Pickup Details <ChevronRight size={14} />
                </Link>
              </div>
            </Card>
          ))}

          <Link
            href="/dashboard/household/post"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#10B981] bg-[#10B981] px-4 text-sm font-semibold text-[#09090B] transition active:scale-[0.98] hover:bg-[#0ea572]"
          >
            <PlusCircle size={17} /> Post Recyclables for Bids
          </Link>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#27272A] px-3.5 py-2.5">
              <h2 className="text-xs font-semibold text-[#FAFAFA]">
                Today&apos;s Market Rates
              </h2>
              <span className="font-mono text-[11px] text-[#A1A1AA]">
                BDT / kg
              </span>
            </div>
            <div className="divide-y divide-[#27272A]">
              {rates.map((rate) => (
                <div
                  key={rate.category}
                  className="flex items-center justify-between px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-medium text-[#FAFAFA]">
                      {WASTE_CATEGORY_META[rate.category].label}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">
                      {WASTE_CATEGORY_META[rate.category].examples}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#10B981]">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Active Posts ({activePosts.length})
              </h2>
              {posts.length > activePosts.length ? (
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="text-xs font-medium text-[#10B981]"
                >
                  View all orders
                </button>
              ) : null}
            </div>

            {loading ? (
              <Card className="p-5 text-center text-xs text-[#A1A1AA]">
                Loading active listings...
              </Card>
            ) : activePosts.length === 0 ? (
              <Card className="p-5 text-center">
                <p className="text-xs font-medium text-[#FAFAFA]">
                  No active waste posts
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Tap Post below to list sorted recyclables and receive bids.
                </p>
              </Card>
            ) : (
              activePosts.map((post) => {
                const pendingBids = post.bids.filter(
                  (b) => b.status === "PENDING",
                );
                const topBid = pendingBids[0] ?? post.acceptedBid;
                return (
                  <Link
                    key={post.id}
                    href={`/dashboard/household/posts/${post.id}`}
                    className="block rounded-xl border border-[#27272A] bg-[#121215] p-3.5 transition active:scale-[0.99] hover:border-[#10B981]/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-[#10B981]">
                            {WASTE_CATEGORY_META[post.category].shortLabel}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                            {post.estimatedWeightKg} kg
                          </span>
                        </div>
                        <h3 className="mt-0.5 truncate text-sm font-semibold text-[#FAFAFA]">
                          {post.title}
                        </h3>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {post.status === "OPEN" ? (
                          <span className="rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#10B981]">
                            {pendingBids.length}{" "}
                            {pendingBids.length === 1 ? "bid" : "bids"}
                          </span>
                        ) : (
                          <StatusBadge status={post.status} />
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-[#A1A1AA]">
                      <span>{post.pickupWindow}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#FAFAFA]">
                        {topBid ? (
                          <span className="text-[#10B981]">
                            Top ৳{topBid.pricePerKg}/kg
                          </span>
                        ) : (
                          "Awaiting bids"
                        )}
                        <ChevronRight size={14} className="text-[#A1A1AA]" />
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
                className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 text-xs font-medium transition active:scale-[0.98] ${
                  statusFilter === key
                    ? "border-[#10B981] bg-[#10B981]/10 text-[#10B981]"
                    : "border-[#27272A] bg-[#121215] text-[#A1A1AA]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <Card className="p-6 text-center text-xs text-[#A1A1AA]">
              Loading your orders...
            </Card>
          ) : filteredPosts.length === 0 ? (
            <Card className="p-6 text-center">
              <p className="text-sm font-medium text-[#FAFAFA]">
                No orders found
              </p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Post your sorted plastics, paper, metal, or e-waste to get bids.
              </p>
              <Link
                href="/dashboard/household/post"
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#10B981] bg-[#10B981] px-4 text-xs font-semibold text-[#09090B]"
              >
                Create Waste Post
              </Link>
            </Card>
          ) : (
            filteredPosts.map((post) => {
              const pendingBids = post.bids.filter(
                (b) => b.status === "PENDING",
              );
              const topBid = pendingBids[0] ?? post.acceptedBid;
              const hasRated = post.ratings.some(
                (r) => r.fromUserId === user?.id,
              );

              return (
                <Card key={post.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-[#10B981]">
                          {WASTE_CATEGORY_META[post.category].shortLabel}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                          {post.estimatedWeightKg} kg
                        </span>
                      </div>
                      <h2 className="mt-1 truncate text-sm font-semibold text-[#FAFAFA]">
                        {post.title}
                      </h2>
                    </div>
                    <StatusBadge status={post.status} />
                  </div>

                  <p className="mt-1.5 text-xs text-[#A1A1AA]">
                    {post.area} · {post.pickupWindow}
                  </p>

                  {post.pickupOtp &&
                  (post.status === "BID_ACCEPTED" ||
                    post.status === "PICKUP_IN_PROGRESS") ? (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-[#10B981]/40 bg-[#09090B] px-3 py-2">
                      <span className="flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                        <KeyRound size={14} className="text-[#10B981]" /> Pickup
                        OTP
                      </span>
                      <span className="font-mono text-base font-bold tracking-widest tabular-nums text-[#10B981]">
                        {post.pickupOtp}
                      </span>
                    </div>
                  ) : null}

                  {post.transaction ? (
                    <p className="mt-2 font-mono text-xs font-semibold tabular-nums text-[#10B981]">
                      Paid ৳{post.transaction.totalAmountBdt} (
                      {post.transaction.actualWeightKg} kg ·{" "}
                      {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]})
                    </p>
                  ) : topBid ? (
                    <p className="mt-2 font-mono text-xs tabular-nums text-[#FAFAFA]">
                      Top offer:{" "}
                      <span className="font-semibold text-[#10B981]">
                        ৳{topBid.pricePerKg}/kg
                      </span>{" "}
                      <span className="text-[#A1A1AA]">
                        ({pendingBids.length}{" "}
                        {pendingBids.length === 1 ? "bid" : "bids"})
                      </span>
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-[#A1A1AA]">
                      Waiting for bids
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#27272A] pt-3">
                    <div className="flex items-center gap-2">
                      {(post.status === "BID_ACCEPTED" ||
                        post.status === "PICKUP_IN_PROGRESS") &&
                      post.acceptedBid?.recycler?.phone ? (
                        <a
                          href={`tel:${post.acceptedBid.recycler.phone}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981]"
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

                      {(post.status === "BID_ACCEPTED" ||
                        post.status === "PICKUP_IN_PROGRESS" ||
                        post.status === "COMPLETED") ? (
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
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#27272A] bg-[#1A1A1F] px-3 text-xs font-medium text-[#FAFAFA] transition active:scale-[0.98]"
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
