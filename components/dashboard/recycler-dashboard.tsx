"use client";

import {
  BadgeCheck,
  Banknote,
  Compass,
  Gavel,
  LoaderCircle,
  MapPin,
  Navigation,
  Phone,
  Search,
  ShieldAlert,
  Star,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { MobileAppShell } from "@/components/mobile/app-shell";
import {
  DisputeBottomSheet,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, TextareaField } from "@/components/ui/field";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import type {
  BidStatus,
  MarketRateItem,
  PaymentMethod,
  PickupTransactionItem,
  RatingItem,
  WasteCategory,
  WastePostItem,
} from "@/types/marketplace";

type RecyclerTab = "feed" | "bids" | "pickups" | "profile";

interface RecyclerBidRecord {
  id: string;
  postId: string;
  recyclerId: string;
  pricePerKg: number;
  estimatedTotalBdt: number;
  note: string | null;
  pickupEta: string | null;
  status: BidStatus;
  createdAt: string;
  updatedAt: string;
  post: {
    id: string;
    category: WasteCategory;
    title: string;
    estimatedWeightKg: number;
    area: string;
    address: string;
    pickupWindow: string;
    status: string;
    seller: {
      id: string;
      fullName: string;
      phone: string;
      area: string;
      ratingAvg: number;
      ratingCount: number;
    };
    transaction: PickupTransactionItem | null;
    ratings: RatingItem[];
  };
}

export function RecyclerDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<RecyclerTab>("feed");
  const [feedPosts, setFeedPosts] = useState<WastePostItem[]>([]);
  const [pickups, setPickups] = useState<WastePostItem[]>([]);
  const [myBids, setMyBids] = useState<RecyclerBidRecord[]>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<WasteCategory | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Bid bottom sheet
  const [bidPost, setBidPost] = useState<WastePostItem | null>(null);
  const [pricePerKg, setPricePerKg] = useState("");
  const [pickupEta, setPickupEta] = useState("Within 2 hours");
  const [bidNote, setBidNote] = useState("");
  const [bidBusy, setBidBusy] = useState(false);
  const [bidError, setBidError] = useState("");

  // Complete Pickup bottom sheet
  const [completePost, setCompletePost] = useState<WastePostItem | null>(null);
  const [actualWeightKg, setActualWeightKg] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [pickupOtp, setPickupOtp] = useState("");
  const [completeBusy, setCompleteBusy] = useState(false);
  const [completeError, setCompleteError] = useState("");

  // Action busy for withdraw/start
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Rating & Dispute
  const [ratingTarget, setRatingTarget] = useState<{
    postId: string;
    name: string;
  } | null>(null);
  const [disputeTarget, setDisputeTarget] = useState<{
    postId: string;
    title: string;
  } | null>(null);

  const verificationStatus = user?.recyclerProfile?.verificationStatus ?? "PENDING";
  const isVerified = verificationStatus === "VERIFIED";

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      const queryStr = params.toString();

      const [postsRes, bidsRes, ratesRes] = await Promise.all([
        apiFetch<{ posts: WastePostItem[]; pickups: WastePostItem[] }>(
          `/api/posts${queryStr ? `?${queryStr}` : ""}`,
        ),
        apiFetch<{ bids: RecyclerBidRecord[] }>("/api/bids"),
        apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
      ]);

      if (postsRes.response.ok && postsRes.result.success && postsRes.result.data) {
        setFeedPosts(postsRes.result.data.posts);
        setPickups(postsRes.result.data.pickups ?? []);
      }
      if (bidsRes.response.ok && bidsRes.result.success && bidsRes.result.data) {
        setMyBids(bidsRes.result.data.bids);
      }
      if (ratesRes.response.ok && ratesRes.result.success && ratesRes.result.data) {
        setRates(ratesRes.result.data.rates);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [categoryFilter, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openBidModal = (post: WastePostItem) => {
    const existing = post.bids.find((b) => b.recyclerId === user?.id);
    const refRate = rates.find((r) => r.category === post.category);
    setBidPost(post);
    setPricePerKg(
      existing
        ? String(existing.pricePerKg)
        : String(refRate?.minPriceBdt ?? WASTE_CATEGORY_META[post.category].defaultMin),
    );
    setPickupEta(existing?.pickupEta ?? "Within 2 hours");
    setBidNote(existing?.note ?? "");
    setBidError("");
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bidPost) return;
    setBidBusy(true);
    setBidError("");
    try {
      const { response, result } = await apiFetch(
        `/api/posts/${bidPost.id}/bids`,
        {
          method: "POST",
          body: JSON.stringify({
            pricePerKg: Number(pricePerKg),
            pickupEta,
            note: bidNote,
          }),
        },
      );
      if (!response.ok || !result.success) {
        setBidError(result.error?.message ?? "Unable to submit bid.");
        void triggerHaptic("error");
        return;
      }
      void triggerHaptic("success");
      setBidPost(null);
      await loadData();
    } catch {
      setBidError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setBidBusy(false);
    }
  };

  const handleWithdrawBid = async (bidId: string) => {
    setActionBusyId(bidId);
    try {
      await apiFetch(`/api/bids/${bidId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "WITHDRAW" }),
      });
      await loadData();
    } finally {
      setActionBusyId(null);
    }
  };

  const handleStartPickup = async (postId: string) => {
    setActionBusyId(postId);
    try {
      const { response } = await apiFetch(`/api/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "PICKUP_IN_PROGRESS" }),
      });
      if (response.ok) {
        void triggerHaptic("medium");
      }
      await loadData();
    } finally {
      setActionBusyId(null);
    }
  };

  const openCompleteModal = (post: WastePostItem) => {
    setCompletePost(post);
    setActualWeightKg(String(post.estimatedWeightKg));
    setPaymentMethod("CASH");
    setPickupOtp("");
    setCompleteError("");
  };

  const handleCompletePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completePost) return;
    setCompleteBusy(true);
    setCompleteError("");
    try {
      const { response, result } = await apiFetch(
        `/api/posts/${completePost.id}/complete`,
        {
          method: "POST",
          body: JSON.stringify({
            actualWeightKg: Number(actualWeightKg),
            paymentMethod,
            pickupOtp: pickupOtp.trim(),
          }),
        },
      );
      if (!response.ok || !result.success) {
        setCompleteError(
          result.error?.message ?? "Unable to verify OTP and complete pickup.",
        );
        void triggerHaptic("error");
        return;
      }
      void triggerHaptic("success");
      setCompletePost(null);
      await loadData();
    } catch {
      setCompleteError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setCompleteBusy(false);
    }
  };

  const activePickupsCount = pickups.filter(
    (p) => p.status === "BID_ACCEPTED" || p.status === "PICKUP_IN_PROGRESS",
  ).length;

  const parsedBidPrice = Number(pricePerKg);
  const estimatedBidTotal =
    bidPost && Number.isFinite(parsedBidPrice) && parsedBidPrice > 0
      ? Math.round(parsedBidPrice * bidPost.estimatedWeightKg)
      : 0;

  const parsedActualWeight = Number(actualWeightKg);
  const finalPayoutBdt =
    completePost?.acceptedBid &&
    Number.isFinite(parsedActualWeight) &&
    parsedActualWeight > 0
      ? Math.round(parsedActualWeight * completePost.acceptedBid.pricePerKg)
      : 0;

  return (
    <MobileAppShell<RecyclerTab>
      title={
        activeTab === "feed"
          ? "Nearby Feed"
          : activeTab === "bids"
            ? "My Bids"
            : activeTab === "pickups"
              ? "Pickups"
              : "Profile"
      }
      subtitle={`${user?.recyclerProfile?.serviceRadiusKm ?? 10} km radius · ${user?.area ?? "Dhaka"}`}
      roleBadge={isVerified ? "Verified" : "Recycler"}
      onRefresh={() => void loadData(true)}
      refreshing={refreshing}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tabs={[
        { id: "feed", label: "Feed", icon: Compass },
        { id: "bids", label: "Bids", icon: Gavel },
        {
          id: "pickups",
          label: "Pickups",
          icon: Truck,
          badge: activePickupsCount,
        },
        { id: "profile", label: "Profile", icon: UserIcon },
      ]}
    >
      {!isVerified ? (
        <Card
          className={`mb-4 p-3.5 ${
            verificationStatus === "REJECTED"
              ? "border-[#F43F5E]/50"
              : "border-[#F59E0B]/50"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              size={18}
              className={`mt-0.5 shrink-0 ${
                verificationStatus === "REJECTED"
                  ? "text-[#F43F5E]"
                  : "text-[#F59E0B]"
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[#FAFAFA]">
                  {verificationStatus === "REJECTED"
                    ? "NID Verification Rejected"
                    : "NID Verification Pending"}
                </h2>
                <StatusBadge status={verificationStatus} />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                {verificationStatus === "REJECTED"
                  ? "Your NID submission could not be approved. Contact EcoBid support."
                  : "An admin is reviewing your NID details. You can browse posts, and bidding unlocks once approved."}
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {activeTab === "feed" ? (
        <div className="space-y-3">
          <search>
            <div className="relative flex items-center">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 text-[#A1A1AA]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search area or material..."
                className="min-h-[48px] w-full rounded-xl border border-[#27272A] bg-[#1A1A1F] pl-10 pr-3.5 text-base text-[#FAFAFA] outline-none placeholder:text-zinc-500 focus:border-[#10B981]"
              />
            </div>
          </search>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98] ${
                categoryFilter === "ALL"
                  ? "border-[#10B981] bg-[#10B981]/10 text-[#10B981]"
                  : "border-[#27272A] bg-[#121215] text-[#A1A1AA]"
              }`}
            >
              All
            </button>
            {WASTE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.98] ${
                  categoryFilter === cat
                    ? "border-[#10B981] bg-[#10B981]/10 text-[#10B981]"
                    : "border-[#27272A] bg-[#121215] text-[#A1A1AA]"
                }`}
              >
                {WASTE_CATEGORY_META[cat].shortLabel}
              </button>
            ))}
          </div>

          {loading ? (
            <Card className="p-6 text-center text-xs text-[#A1A1AA]">
              Loading nearby listings...
            </Card>
          ) : feedPosts.length === 0 ? (
            <Card className="p-6 text-center">
              <p className="text-sm font-medium text-[#FAFAFA]">
                No open listings in your radius
              </p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Try expanding your service radius in Profile or check back shortly.
              </p>
            </Card>
          ) : (
            feedPosts.map((post) => {
              const myExistingBid = post.bids.find(
                (b) => b.recyclerId === user?.id,
              );
              const highestBid = post.bids[0];
              return (
                <Card key={post.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-[#10B981]">
                          {WASTE_CATEGORY_META[post.category].shortLabel}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#FAFAFA]">
                          {post.estimatedWeightKg} kg
                        </span>
                        {typeof post.distanceKm === "number" ? (
                          <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                            · {post.distanceKm} km
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                        {post.title}
                      </h2>
                    </div>
                    {highestBid ? (
                      <div className="shrink-0 text-right">
                        <span className="block text-[10px] text-[#A1A1AA]">
                          Top bid
                        </span>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#10B981]">
                          ৳{highestBid.pricePerKg}/kg
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs text-[#A1A1AA]">
                    {post.description}
                  </p>

                  {post.photos.length > 0 ? (
                    <div className="mt-2.5 flex gap-2 overflow-x-auto">
                      {post.photos.map((src, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={i}
                          src={src}
                          alt={`Listing ${i + 1}`}
                          className="h-16 w-20 shrink-0 rounded-lg border border-[#27272A] object-cover"
                        />
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#27272A] pt-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate text-xs text-[#FAFAFA]">
                        <MapPin size={12} className="shrink-0 text-[#10B981]" />
                        <span className="truncate">{post.area}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                        {post.pickupWindow}
                      </p>
                    </div>
                    <Button
                      size="small"
                      disabled={!isVerified}
                      variant={myExistingBid ? "secondary" : "primary"}
                      onClick={() => openBidModal(post)}
                    >
                      {myExistingBid
                        ? `Update (৳${myExistingBid.pricePerKg})`
                        : "Place Bid"}
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      ) : null}

      {activeTab === "bids" ? (
        <div className="space-y-3">
          {myBids.length === 0 ? (
            <Card className="p-6 text-center">
              <p className="text-sm font-medium text-[#FAFAFA]">No bids placed yet</p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Browse the Nearby Feed and offer a competitive ৳/kg rate.
              </p>
            </Card>
          ) : (
            myBids.map((bid) => (
              <Card key={bid.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-[#10B981]">
                      {WASTE_CATEGORY_META[bid.post.category].shortLabel} ·{" "}
                      <span className="font-mono tabular-nums">
                        {bid.post.estimatedWeightKg} kg
                      </span>
                    </span>
                    <h2 className="mt-0.5 truncate text-sm font-semibold text-[#FAFAFA]">
                      {bid.post.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#A1A1AA]">
                      {bid.post.area} · {bid.post.pickupWindow}
                    </p>
                  </div>
                  <StatusBadge status={bid.status} />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#27272A] pt-3">
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#10B981]">
                      ৳{bid.pricePerKg}/kg
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                      Est. total ৳{bid.estimatedTotalBdt}
                    </p>
                  </div>
                  {bid.status === "PENDING" ? (
                    <Button
                      size="small"
                      variant="danger"
                      disabled={actionBusyId === bid.id}
                      onClick={() => handleWithdrawBid(bid.id)}
                    >
                      {actionBusyId === bid.id ? (
                        <LoaderCircle size={14} className="animate-spin" />
                      ) : null}
                      Withdraw
                    </Button>
                  ) : bid.status === "ACCEPTED" ? (
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => setActiveTab("pickups")}
                    >
                      Go to Pickups
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {activeTab === "pickups" ? (
        <div className="space-y-3">
          {pickups.length === 0 ? (
            <Card className="p-6 text-center">
              <p className="text-sm font-medium text-[#FAFAFA]">
                No assigned pickups yet
              </p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Accepted offers will appear here with the household&apos;s address and phone.
              </p>
            </Card>
          ) : (
            pickups.map((post) => (
              <Card key={post.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-[#10B981]">
                      {WASTE_CATEGORY_META[post.category].label}
                    </span>
                    <h2 className="mt-0.5 text-sm font-semibold text-[#FAFAFA]">
                      {post.title}
                    </h2>
                  </div>
                  <StatusBadge status={post.status} />
                </div>

                <div className="mt-2.5 space-y-1 rounded-xl border border-[#27272A] bg-[#09090B] p-3 text-xs">
                  <p className="text-[#FAFAFA]">
                    Seller: {post.seller?.fullName}
                    {post.seller?.phone ? (
                      <span className="ml-1.5 font-mono tabular-nums text-[#10B981]">
                        {post.seller.phone}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[#A1A1AA]">
                    Pickup: {post.address}, {post.area}
                  </p>
                  <p className="font-mono tabular-nums text-[#A1A1AA]">
                    Agreed rate: ৳{post.acceptedBid?.pricePerKg}/kg · Est.{" "}
                    {post.estimatedWeightKg} kg
                  </p>
                </div>

                {post.status === "BID_ACCEPTED" ||
                post.status === "PICKUP_IN_PROGRESS" ? (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {post.seller?.phone ? (
                      <a
                        href={`tel:${post.seller.phone}`}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#27272A] bg-[#1A1A1F] px-3 text-xs font-medium text-[#FAFAFA] transition active:scale-[0.98]"
                      >
                        <Phone size={14} className="text-[#10B981]" /> Call Seller
                      </a>
                    ) : null}
                    <a
                      href={
                        typeof post.lat === "number" && typeof post.lng === "number"
                          ? `https://www.google.com/maps/dir/?api=1&destination=${post.lat},${post.lng}`
                          : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                              `${post.address}, ${post.area}, Bangladesh`,
                            )}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#27272A] bg-[#1A1A1F] px-3 text-xs font-medium text-[#FAFAFA] transition active:scale-[0.98] ${
                        post.seller?.phone ? "" : "col-span-2"
                      }`}
                    >
                      <Navigation size={14} className="text-[#10B981]" /> Directions
                    </a>
                  </div>
                ) : null}

                {post.transaction ? (
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-[#10B981]/30 bg-[#10B981]/5 px-3 py-2.5 text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-[#10B981]">
                      <BadgeCheck size={14} /> Completed ({PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]})
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#FAFAFA]">
                      {post.transaction.actualWeightKg} kg · ৳{post.transaction.totalAmountBdt}
                    </span>
                  </div>
                ) : null}

                <div className="mt-3 space-y-2">
                  {post.status === "BID_ACCEPTED" ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={actionBusyId === post.id}
                        onClick={() => handleStartPickup(post.id)}
                      >
                        {actionBusyId === post.id ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <Truck size={14} />
                        )}
                        Start Pickup
                      </Button>
                      <Button size="small" onClick={() => openCompleteModal(post)}>
                        <Banknote size={14} /> Weigh & OTP
                      </Button>
                    </div>
                  ) : null}

                  {post.status === "PICKUP_IN_PROGRESS" ? (
                    <Button
                      className="w-full"
                      onClick={() => openCompleteModal(post)}
                    >
                      <Banknote size={16} /> Weigh, Pay & Verify OTP
                    </Button>
                  ) : null}

                  {post.status === "COMPLETED" &&
                  !post.ratings.some((r) => r.fromUserId === user?.id) ? (
                    <Button
                      size="small"
                      className="w-full"
                      onClick={() =>
                        setRatingTarget({
                          postId: post.id,
                          name: post.seller?.fullName ?? "Household",
                        })
                      }
                    >
                      <Star size={14} /> Rate Household
                    </Button>
                  ) : null}

                  <Button
                    size="small"
                    variant="ghost"
                    className="w-full"
                    onClick={() =>
                      setDisputeTarget({
                        postId: post.id,
                        title: post.title,
                      })
                    }
                  >
                    Report Issue
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {activeTab === "profile" ? <ProfileTab /> : null}

      <BottomSheet
        open={Boolean(bidPost)}
        onClose={() => setBidPost(null)}
        title={bidPost?.title ?? "Place Bid"}
        subtitle={
          bidPost
            ? `${WASTE_CATEGORY_META[bidPost.category].label} · Est. ${bidPost.estimatedWeightKg} kg`
            : undefined
        }
      >
        {bidPost ? (
          <form onSubmit={handleSubmitBid} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-xs">
              <span className="text-[#A1A1AA]">Reference range</span>
              <span className="font-mono tabular-nums text-[#FAFAFA]">
                ৳
                {rates.find((r) => r.category === bidPost.category)?.minPriceBdt ??
                  WASTE_CATEGORY_META[bidPost.category].defaultMin}
                –
                {rates.find((r) => r.category === bidPost.category)?.maxPriceBdt ??
                  WASTE_CATEGORY_META[bidPost.category].defaultMax}
                /kg
              </span>
            </div>

            <Field
              label="Your offer (BDT per kg)"
              type="number"
              step="0.5"
              min="1"
              required
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
            />

            <div className="flex items-center justify-between rounded-xl border border-[#10B981]/30 bg-[#10B981]/5 px-3.5 py-2.5">
              <span className="text-xs text-[#A1A1AA]">
                Estimated total ({bidPost.estimatedWeightKg} kg)
              </span>
              <span className="font-mono text-base font-semibold tabular-nums text-[#10B981]">
                ৳{estimatedBidTotal}
              </span>
            </div>

            <Field
              label="Pickup ETA"
              placeholder="e.g. Today 3:00 PM"
              value={pickupEta}
              onChange={(e) => setPickupEta(e.target.value)}
            />

            <TextareaField
              label="Note to seller (optional)"
              placeholder="Digital scale brought on-site, instant cash or bKash..."
              value={bidNote}
              onChange={(e) => setBidNote(e.target.value)}
            />

            {bidError ? (
              <p
                role="alert"
                className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs text-[#F43F5E]"
              >
                {bidError}
              </p>
            ) : null}

            <Button type="submit" disabled={bidBusy} className="w-full">
              {bidBusy ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" /> Submitting...
                </>
              ) : (
                "Submit BDT/kg Offer"
              )}
            </Button>
          </form>
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={Boolean(completePost)}
        onClose={() => setCompletePost(null)}
        title="Complete Pickup"
        subtitle={completePost?.title}
      >
        {completePost ? (
          <form onSubmit={handleCompletePickup} className="space-y-4">
            <Field
              label="Measured weight on scale (kg)"
              type="number"
              step="0.1"
              min="0.1"
              required
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={actualWeightKg}
              onChange={(e) => setActualWeightKg(e.target.value)}
            />

            <div className="flex items-center justify-between rounded-xl border border-[#10B981]/40 bg-[#09090B] px-3.5 py-3">
              <div>
                <p className="text-xs text-[#A1A1AA]">Final payout</p>
                <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                  Rate: ৳{completePost.acceptedBid?.pricePerKg}/kg
                </p>
              </div>
              <span className="font-mono text-xl font-bold tabular-nums text-[#10B981]">
                ৳{finalPayoutBdt}
              </span>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-[#A1A1AA]">
                Payment method
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["CASH", "BKASH", "NAGAD"] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`min-h-[48px] rounded-xl border text-xs font-medium transition active:scale-[0.98] ${
                      paymentMethod === method
                        ? "border-[#10B981] bg-[#10B981]/10 text-[#10B981]"
                        : "border-[#27272A] bg-[#1A1A1F] text-[#A1A1AA]"
                    }`}
                  >
                    {method === "CASH"
                      ? "Cash"
                      : method === "BKASH"
                        ? "bKash"
                        : "Nagad"}
                  </button>
                ))}
              </div>
            </div>

            <Field
              label="Household 4-digit OTP"
              type="text"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              required
              placeholder="0000"
              className="font-mono text-center text-lg tracking-[0.35em] tabular-nums"
              value={pickupOtp}
              onChange={(e) =>
                setPickupOtp(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
            />

            {completeError ? (
              <p
                role="alert"
                className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs text-[#F43F5E]"
              >
                {completeError}
              </p>
            ) : null}

            <Button type="submit" disabled={completeBusy} className="w-full">
              {completeBusy ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" /> Verifying OTP...
                </>
              ) : (
                "Confirm Payment & Complete"
              )}
            </Button>
          </form>
        ) : null}
      </BottomSheet>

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
