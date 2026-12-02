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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { EmptyState } from "@/components/ui/empty-state";
import { Field, TextareaField } from "@/components/ui/field";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { ListingCardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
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
type FeedSort = "nearest" | "weight" | "newest";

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

function SegmentedOtpInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = [0, 1, 2, 3].map((i) => value[i] ?? "");

  const updateDigit = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 4);
      onChange(pasted);
      const focusIdx = Math.min(3, pasted.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(next.join(""));
    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-ledger-secondary">
        Household 4-digit OTP
      </p>
      <div className="grid grid-cols-4 gap-2.5">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            maxLength={4}
            aria-label={`OTP digit ${idx + 1}`}
            value={digit}
            onChange={(e) => updateDigit(idx, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digit && idx > 0) {
                inputRefs.current[idx - 1]?.focus();
              }
            }}
            className="h-14 w-full rounded-xl border border-ledger-border bg-ledger-recessed text-center font-mono text-2xl font-bold tabular-nums text-ledger-ink outline-none transition focus:border-[1.5px] focus:border-ledger-forest focus:bg-ledger-surface"
          />
        ))}
      </div>
    </div>
  );
}

export function RecyclerDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<RecyclerTab>("feed");
  const [feedPosts, setFeedPosts] = useState<WastePostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pickups, setPickups] = useState<WastePostItem[]>([]);
  const [myBids, setMyBids] = useState<RecyclerBidRecord[]>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<WasteCategory | "ALL">(
    "ALL",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<FeedSort>("nearest");

  // Lightbox
  const [lightboxData, setLightboxData] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);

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
  const [otpShakeKey, setOtpShakeKey] = useState(0);
  const [pickupSuccessMsg, setPickupSuccessMsg] = useState<string | null>(null);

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

  const verificationStatus =
    user?.recyclerProfile?.verificationStatus ?? "PENDING";
  const isVerified = verificationStatus === "VERIFIED";

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const params = new URLSearchParams();
        if (categoryFilter !== "ALL") params.set("category", categoryFilter);
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        params.set("limit", "20");
        const queryStr = params.toString();

        const [postsRes, bidsRes, ratesRes] = await Promise.all([
          apiFetch<{
            posts: WastePostItem[];
            pickups: WastePostItem[];
            nextCursor?: string | null;
          }>(`/api/posts?${queryStr}`),
          apiFetch<{ bids: RecyclerBidRecord[] }>("/api/bids"),
          apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
        ]);

        if (postsRes.response.ok && postsRes.result.success && postsRes.result.data) {
          setFeedPosts(postsRes.result.data.posts);
          setPickups(postsRes.result.data.pickups ?? []);
          setNextCursor(postsRes.result.data.nextCursor ?? null);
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
    },
    [categoryFilter, searchQuery],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useForegroundPolling(() => loadData(false), 15_000, activeTab !== "profile");

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      params.set("cursor", nextCursor);
      params.set("limit", "20");

      const { response, result } = await apiFetch<{
        posts: WastePostItem[];
        nextCursor?: string | null;
      }>(`/api/posts?${params.toString()}`);

      if (response.ok && result.success && result.data) {
        const incoming = result.data.posts;
        setFeedPosts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
        });
        setNextCursor(result.data.nextCursor ?? null);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const sortedFeedPosts = useMemo(() => {
    const copy = [...feedPosts];
    if (sortBy === "nearest") {
      copy.sort((a, b) => {
        const dA =
          typeof a.distanceKm === "number" ? a.distanceKm : Number.POSITIVE_INFINITY;
        const dB =
          typeof b.distanceKm === "number" ? b.distanceKm : Number.POSITIVE_INFINITY;
        if (dA !== dB) return dA - dB;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else if (sortBy === "weight") {
      copy.sort((a, b) => b.estimatedWeightKg - a.estimatedWeightKg);
    } else {
      copy.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    return copy;
  }, [feedPosts, sortBy]);

  const openBidModal = (post: WastePostItem) => {
    const existing = post.bids.find((b) => b.recyclerId === user?.id);
    const refRate = rates.find((r) => r.category === post.category);
    setBidPost(post);
    setPricePerKg(
      existing
        ? String(existing.pricePerKg)
        : String(
            refRate?.minPriceBdt ?? WASTE_CATEGORY_META[post.category].defaultMin,
          ),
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
      showToast({
        title: "Bid submitted",
        description: `৳${pricePerKg}/kg offer sent to seller.`,
      });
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
      const { response } = await apiFetch(`/api/bids/${bidId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "WITHDRAW" }),
      });
      if (response.ok) {
        showToast({ title: "Bid withdrawn", tone: "ochre" });
      }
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
        showToast({ title: "Pickup started" });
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
    if (pickupOtp.trim().length !== 4) {
      setCompleteError("Enter all 4 digits of the household OTP.");
      setOtpShakeKey((k) => k + 1);
      void triggerHaptic("error");
      return;
    }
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
        setOtpShakeKey((k) => k + 1);
        void triggerHaptic("error");
        return;
      }
      void triggerHaptic("success");
      setPickupSuccessMsg(
        `Pickup completed · ৳${finalPayoutBdt} settled for ${completePost.title}`,
      );
      window.setTimeout(() => setPickupSuccessMsg(null), 4500);
      showToast({
        title: "OTP verified",
        description: `Pickup settled for ৳${finalPayoutBdt}.`,
      });
      setCompletePost(null);
      await loadData();
    } catch {
      setCompleteError("Connection error. Try again.");
      setOtpShakeKey((k) => k + 1);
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
              ? "border-ledger-crimson/40"
              : "border-ledger-ochre/40"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              size={18}
              className={`mt-0.5 shrink-0 ${
                verificationStatus === "REJECTED"
                  ? "text-ledger-crimson"
                  : "text-ledger-ochre"
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-ledger-ink">
                  {verificationStatus === "REJECTED"
                    ? "NID Verification Rejected"
                    : "NID Verification Pending"}
                </h2>
                <StatusBadge status={verificationStatus} />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ledger-secondary">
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
                className="pointer-events-none absolute left-3.5 text-ledger-muted"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search area or material..."
                className="min-h-[48px] w-full rounded-xl border border-ledger-border bg-ledger-recessed pl-10 pr-3.5 text-base text-ledger-ink outline-none placeholder:text-ledger-muted focus:border-[1.5px] focus:border-ledger-forest focus:bg-ledger-surface"
              />
            </div>
          </search>

          <div className="eco-mask-fade-r no-scrollbar flex gap-1.5 overflow-x-auto pb-1 pr-8">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`min-h-[42px] shrink-0 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                categoryFilter === "ALL"
                  ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                  : "border-ledger-border bg-ledger-surface text-ledger-secondary shadow-ledger"
              }`}
            >
              All
            </button>
            {WASTE_CATEGORIES.map((cat) => {
              const meta = WASTE_CATEGORY_META[cat];
              const selected = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                    selected
                      ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                      : "border-ledger-border bg-ledger-surface text-ledger-secondary shadow-ledger"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: selected ? "#FAF9F6" : meta.swatchColor,
                    }}
                  />
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-ledger-border bg-ledger-recessed/70 p-1">
            {(
              [
                ["nearest", "Nearest"],
                ["weight", "Highest Weight"],
                ["newest", "Newest"],
              ] as const
            ).map(([key, label]) => {
              const active = sortBy === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSortBy(key)}
                  className={`min-h-[36px] flex-1 rounded-lg px-2 text-[11px] font-semibold transition ${
                    active
                      ? "bg-ledger-surface text-ledger-ink shadow-ledger"
                      : "text-ledger-muted hover:text-ledger-ink"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : sortedFeedPosts.length === 0 ? (
            <EmptyState
              variant="scale"
              title="No open listings in your radius"
              description="Try expanding your service radius in Profile or check back shortly."
            />
          ) : (
            <>
              {sortedFeedPosts.map((post, idx) => {
                const myExistingBid = post.bids.find(
                  (b) => b.recyclerId === user?.id,
                );
                const highestBid = post.bids[0];
                const meta = WASTE_CATEGORY_META[post.category];
                return (
                  <Card
                    key={post.id}
                    style={
                      idx < 6
                        ? { animationDelay: `${idx * 35}ms` }
                        : undefined
                    }
                    className="eco-fade-up p-4"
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
                          <span className="font-mono text-[11px] font-semibold tabular-nums text-ledger-ochre">
                            {post.estimatedWeightKg} kg
                          </span>
                          {typeof post.distanceKm === "number" ? (
                            <span className="font-mono text-[11px] tabular-nums text-ledger-muted">
                              · {post.distanceKm} km
                            </span>
                          ) : null}
                        </div>
                        <h2 className="mt-1 text-sm font-bold text-ledger-ink">
                          {post.title}
                        </h2>
                      </div>
                      {highestBid ? (
                        <div className="shrink-0 text-right">
                          <span className="block text-[10px] font-medium text-ledger-muted">
                            Top bid
                          </span>
                          <span className="font-mono text-xs font-bold tabular-nums text-ledger-ochre">
                            ৳{highestBid.pricePerKg}/kg
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs text-ledger-secondary">
                      {post.description}
                    </p>

                    {post.photos.length > 0 ? (
                      <div className="mt-2.5 flex gap-2 overflow-x-auto">
                        {post.photos.map((src, i) => (
                          <button
                            key={i}
                            type="button"
                            aria-label={`Inspect photo ${i + 1} for ${post.title}`}
                            onClick={() =>
                              setLightboxData({
                                images: post.photos,
                                index: i,
                                title: post.title,
                              })
                            }
                            className="shrink-0 overflow-hidden rounded-lg border border-ledger-border bg-ledger-recessed transition active:scale-[0.97]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={`Listing ${i + 1}`}
                              className="h-16 w-20 object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-ledger-border pt-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate text-xs font-medium text-ledger-ink">
                          <MapPin
                            size={12}
                            className="shrink-0 text-ledger-forest"
                          />
                          <span className="truncate">{post.area}</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-ledger-muted">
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
              })}

              {nextCursor ? (
                <Button
                  variant="secondary"
                  className="w-full"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                >
                  {loadingMore ? (
                    <>
                      <LoaderCircle size={15} className="animate-spin" /> Loading
                      more...
                    </>
                  ) : (
                    "Load More Listings"
                  )}
                </Button>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {activeTab === "bids" ? (
        <div className="space-y-3">
          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : myBids.length === 0 ? (
            <EmptyState
              variant="ledger"
              title="No bids placed yet"
              description="Browse the Nearby Feed and offer a competitive ৳/kg rate."
            />
          ) : (
            myBids.map((bid) => {
              const meta = WASTE_CATEGORY_META[bid.post.category];
              return (
                <Card key={bid.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ledger-secondary">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.swatchColor }}
                        />
                        {meta.shortLabel} ·{" "}
                        <span className="font-mono tabular-nums text-ledger-ink">
                          {bid.post.estimatedWeightKg} kg
                        </span>
                      </span>
                      <h2 className="mt-0.5 truncate text-sm font-bold text-ledger-ink">
                        {bid.post.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-ledger-secondary">
                        {bid.post.area} · {bid.post.pickupWindow}
                      </p>
                    </div>
                    <StatusBadge status={bid.status} />
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-ledger-border pt-3">
                    <div>
                      <p className="font-mono text-sm font-bold tabular-nums text-ledger-forest">
                        ৳{bid.pricePerKg}/kg
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-ledger-muted">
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
              );
            })
          )}
        </div>
      ) : null}

      {activeTab === "pickups" ? (
        <div className="space-y-3">
          {pickupSuccessMsg ? (
            <div className="eco-pop flex items-center gap-2.5 rounded-xl border border-ledger-forest/35 bg-ledger-forest/10 px-3.5 py-3 text-xs font-semibold text-ledger-forest">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4 shrink-0 text-ledger-forest"
              >
                <path
                  d="M5 13l4 4L19 7"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="eco-check-draw"
                />
              </svg>
              <span>{pickupSuccessMsg}</span>
            </div>
          ) : null}
          {loading ? (
            <div className="space-y-3">
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : pickups.length === 0 ? (
            <EmptyState
              variant="scale"
              title="No assigned pickups yet"
              description="Accepted offers will appear here with the household's address and phone."
            />
          ) : (
            pickups.map((post) => (
              <Card key={post.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-ledger-forest">
                      {WASTE_CATEGORY_META[post.category].label}
                    </span>
                    <h2 className="mt-0.5 text-sm font-bold text-ledger-ink">
                      {post.title}
                    </h2>
                  </div>
                  <StatusBadge status={post.status} />
                </div>

                <div className="mt-2.5 space-y-1 rounded-xl border border-ledger-border bg-ledger-recessed/65 p-3 text-xs">
                  <p className="font-medium text-ledger-ink">
                    Seller: {post.seller?.fullName}
                    {post.seller?.phone ? (
                      <span className="ml-1.5 font-mono font-semibold tabular-nums text-ledger-forest">
                        {post.seller.phone}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-ledger-secondary">
                    Pickup: {post.address}, {post.area}
                  </p>
                  <p className="font-mono tabular-nums text-ledger-secondary">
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
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink shadow-ledger transition active:scale-[0.98]"
                      >
                        <Phone size={14} className="text-ledger-forest" /> Call
                        Seller
                      </a>
                    ) : null}
                    <a
                      href={
                        typeof post.lat === "number" &&
                        typeof post.lng === "number"
                          ? `https://www.google.com/maps/dir/?api=1&destination=${post.lat},${post.lng}`
                          : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                              `${post.address}, ${post.area}, Bangladesh`,
                            )}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink shadow-ledger transition active:scale-[0.98] ${
                        post.seller?.phone ? "" : "col-span-2"
                      }`}
                    >
                      <Navigation size={14} className="text-ledger-forest" />{" "}
                      Directions
                    </a>
                  </div>
                ) : null}

                {post.transaction ? (
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-ledger-forest/35 bg-ledger-forest/10 px-3 py-2.5 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-ledger-forest">
                      <BadgeCheck size={14} /> Completed (
                      {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]})
                    </span>
                    <span className="font-mono font-bold tabular-nums text-ledger-ink">
                      {post.transaction.actualWeightKg} kg · ৳
                      {post.transaction.totalAmountBdt}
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
                        <Banknote size={14} /> Weigh &amp; OTP
                      </Button>
                    </div>
                  ) : null}

                  {post.status === "PICKUP_IN_PROGRESS" ? (
                    <Button
                      className="w-full"
                      onClick={() => openCompleteModal(post)}
                    >
                      <Banknote size={16} /> Weigh, Pay &amp; Verify OTP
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

      <ImageLightbox
        images={lightboxData?.images ?? []}
        initialIndex={lightboxData ? lightboxData.index : null}
        altPrefix={lightboxData?.title ?? "Waste material"}
        onClose={() => setLightboxData(null)}
      />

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
            <div className="flex items-center justify-between rounded-xl border border-ledger-border bg-ledger-recessed px-3.5 py-2.5 text-xs">
              <span className="text-ledger-secondary">Reference range</span>
              <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                ৳
                {rates.find((r) => r.category === bidPost.category)
                  ?.minPriceBdt ??
                  WASTE_CATEGORY_META[bidPost.category].defaultMin}
                –
                {rates.find((r) => r.category === bidPost.category)
                  ?.maxPriceBdt ??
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
              inputClassName="font-mono font-semibold tabular-nums"
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
            />

            <div className="flex items-center justify-between rounded-xl border border-ledger-forest/30 bg-ledger-forest/10 px-3.5 py-2.5">
              <span className="text-xs font-medium text-ledger-secondary">
                Estimated total ({bidPost.estimatedWeightKg} kg)
              </span>
              <span
                key={estimatedBidTotal}
                className="eco-value-pop font-mono text-base font-bold tabular-nums text-ledger-forest"
              >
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
                className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2.5 text-xs font-medium text-ledger-crimson"
              >
                {bidError}
              </p>
            ) : null}

            <Button type="submit" disabled={bidBusy} className="w-full">
              {bidBusy ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />{" "}
                  Submitting...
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
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-ledger-border bg-ledger-recessed/75 p-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
                  Estimated Weight
                </p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-ledger-secondary">
                  {completePost.estimatedWeightKg} kg
                </p>
              </div>
              <div className="border-l border-ledger-border pl-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ledger-ochre">
                  Scale Weight
                </p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-ledger-ink">
                  {Number.isFinite(parsedActualWeight) && parsedActualWeight > 0
                    ? `${parsedActualWeight} kg`
                    : "0 kg"}
                </p>
              </div>
            </div>

            <Field
              label="Measured weight on scale (kg)"
              type="number"
              step="0.1"
              min="0.1"
              required
              inputMode="decimal"
              inputClassName="font-mono font-bold tabular-nums"
              value={actualWeightKg}
              onChange={(e) => setActualWeightKg(e.target.value)}
            />

            <div className="rounded-xl border border-dashed border-ledger-forest/45 bg-ledger-forest/10 px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ledger-secondary">
                    Final Payout Receipt
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-ledger-secondary">
                    {Number.isFinite(parsedActualWeight) &&
                    parsedActualWeight > 0
                      ? parsedActualWeight
                      : 0}{" "}
                    kg × ৳{completePost.acceptedBid?.pricePerKg}/kg
                  </p>
                </div>
                <span
                  key={finalPayoutBdt}
                  className="eco-value-pop font-mono text-2xl font-bold tabular-nums text-ledger-forest"
                >
                  ৳{finalPayoutBdt}
                </span>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-ledger-secondary">
                Payment method
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["CASH", "BKASH", "NAGAD"] as PaymentMethod[]).map(
                  (method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`min-h-[48px] rounded-xl border text-xs font-semibold transition active:scale-[0.98] ${
                        paymentMethod === method
                          ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                          : "border-ledger-border bg-ledger-recessed text-ledger-secondary"
                      }`}
                    >
                      {method === "CASH"
                        ? "Cash"
                        : method === "BKASH"
                          ? "bKash"
                          : "Nagad"}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div key={otpShakeKey} className={otpShakeKey > 0 ? "eco-shake" : ""}>
              <SegmentedOtpInput value={pickupOtp} onChange={setPickupOtp} />
            </div>

            {completeError ? (
              <p
                key={`err-${otpShakeKey}`}
                role="alert"
                className="eco-shake rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2.5 text-xs font-medium text-ledger-crimson"
              >
                {completeError}
              </p>
            ) : null}

            <Button type="submit" disabled={completeBusy} className="w-full">
              {completeBusy ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" /> Verifying
                  OTP...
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
