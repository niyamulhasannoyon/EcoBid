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
  Star,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { MobileAppShell } from "@/components/mobile/app-shell";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import {
  DisputeBottomSheet,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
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
          ? "Nearby"
          : activeTab === "bids"
            ? "My Bids"
            : activeTab === "pickups"
              ? "Pickups"
              : "Profile"
      }
      subtitle={user?.recyclerProfile?.businessName ?? user?.area}
      roleBadge={isVerified ? "Verified" : "Pending NID"}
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
        <div
          className={`mb-4 rounded-2xl border p-3.5 ${
            verificationStatus === "REJECTED"
              ? "border-ledger-crimson/30 bg-ledger-crimson/10"
              : "border-ledger-ochre/30 bg-ledger-ochre/10"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-ledger-ink">
              {verificationStatus === "REJECTED"
                ? "NID verification rejected"
                : "NID verification pending"}
            </h2>
            <StatusBadge status={verificationStatus} />
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ledger-secondary">
            {verificationStatus === "REJECTED"
              ? "Your NID could not be approved. Contact support."
              : "An admin is reviewing your NID. Bidding unlocks once approved."}
          </p>
        </div>
      ) : null}

      {activeTab === "feed" ? (
        <div className="space-y-4">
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
                className="min-h-[46px] w-full rounded-2xl border border-ledger-border bg-ledger-surface pl-10 pr-3.5 text-base text-ledger-ink shadow-ledger outline-none placeholder:text-ledger-muted focus:border-ledger-forest focus:ring-4 focus:ring-ledger-ringFocus"
              />
            </div>
          </search>

          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic("light");
                setCategoryFilter("ALL");
              }}
              className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-xs font-bold transition active:scale-[0.98] ${
                categoryFilter === "ALL"
                  ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
                  : "border-ledger-border bg-ledger-surface text-ledger-secondary"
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
                  onClick={() => {
                    void triggerHaptic("light");
                    setCategoryFilter(cat);
                  }}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition active:scale-[0.98] ${
                    selected
                      ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
                      : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: selected ? "#FFFFFF" : meta.swatchColor,
                    }}
                  />
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-ledger-border bg-ledger-recessed p-1">
            {(
              [
                ["nearest", "Nearest"],
                ["weight", "Heaviest"],
                ["newest", "Newest"],
              ] as const
            ).map(([key, label]) => {
              const active = sortBy === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    void triggerHaptic("light");
                    setSortBy(key);
                  }}
                  className={`min-h-[34px] rounded-xl px-2 text-xs font-bold transition ${
                    active
                      ? "bg-ledger-surface text-ledger-ink shadow-sm"
                      : "text-ledger-muted hover:text-ledger-ink"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div>
              <ListingCardSkeleton />
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : sortedFeedPosts.length === 0 ? (
            <EmptyState
              title="No open posts nearby"
              description="Expand your service radius in Profile or check back later."
            />
          ) : (
            <div className="space-y-3">
              {sortedFeedPosts.map((post) => {
                const myExistingBid = post.bids.find(
                  (b) => b.recyclerId === user?.id,
                );
                const highestBid = post.bids[0];
                const meta = WASTE_CATEGORY_META[post.category];
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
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
                            <span className="font-mono font-bold tabular-nums text-ledger-ink">
                              {post.estimatedWeightKg} kg
                            </span>
                            {typeof post.distanceKm === "number" ? (
                              <span className="font-mono tabular-nums text-ledger-muted">
                                {" "}
                                · {post.distanceKm} km
                              </span>
                            ) : null}
                          </p>
                          <h2 className="mt-0.5 text-sm font-bold text-ledger-ink">
                            {post.title}
                          </h2>
                        </div>
                      </div>
                      {highestBid ? (
                        <div className="shrink-0 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 py-1 text-right">
                          <span className="block text-[10px] font-medium text-ledger-muted">
                            Top bid
                          </span>
                          <span className="font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                            ৳{highestBid.pricePerKg}/kg
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ledger-secondary">
                      {post.description}
                    </p>

                    {post.photos.length > 0 ? (
                      <div className="mt-3 flex gap-2 overflow-x-auto">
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
                            className="shrink-0 overflow-hidden rounded-xl border border-ledger-border bg-ledger-recessed transition active:scale-[0.97]"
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

                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-ledger-border/70 pt-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate text-xs font-semibold text-ledger-ink">
                          <MapPin
                            size={12}
                            className="shrink-0 text-ledger-accentInk"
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
                          : "Place bid"}
                      </Button>
                    </div>
                  </article>
                );
              })}

              {nextCursor ? (
                <div className="pt-2">
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                  >
                    {loadingMore ? (
                      <>
                        <LoaderCircle size={15} className="animate-spin" /> Loading...
                      </>
                    ) : (
                      "Load more"
                    )}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "bids" ? (
        <div>
          {loading ? (
            <div>
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : myBids.length === 0 ? (
            <EmptyState
              title="No bids yet"
              description="Browse Nearby to send per-kg offers."
            />
          ) : (
            <div className="space-y-3">
              {myBids.map((bid) => {
                const meta = WASTE_CATEGORY_META[bid.post.category];
                return (
                  <article
                    key={bid.id}
                    className="rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${meta.swatchColor}16` }}
                        >
                          <WasteCategoryGlyph category={bid.post.category} size={18} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-ledger-secondary">
                            {meta.shortLabel} ·{" "}
                            <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                              {bid.post.estimatedWeightKg} kg
                            </span>
                          </p>
                          <h2 className="mt-0.5 truncate text-sm font-bold text-ledger-ink">
                            {bid.post.title}
                          </h2>
                          <p className="mt-0.5 text-xs text-ledger-secondary">
                            {bid.post.area} · {bid.post.pickupWindow}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={bid.status} />
                    </div>

                    <div className="mt-3.5 flex items-center justify-between border-t border-ledger-border/70 pt-3">
                      <div>
                        <p className="font-mono text-sm font-extrabold tabular-nums text-ledger-ink">
                          ৳{bid.pricePerKg}/kg
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-ledger-muted">
                          Est. ৳{bid.estimatedTotalBdt}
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
                          View pickup
                        </Button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "pickups" ? (
        <div className="space-y-3.5">
          {pickupSuccessMsg ? (
            <div className="rounded-2xl border border-ledger-glassBorder bg-ledger-forest/10 px-3.5 py-3 text-xs font-bold text-ledger-accentInk">
              {pickupSuccessMsg}
            </div>
          ) : null}
          {loading ? (
            <div>
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : pickups.length === 0 ? (
            <EmptyState
              title="No pickups yet"
              description="Accepted offers appear here with the seller's address and phone."
            />
          ) : (
            <div className="space-y-3">
              {pickups.map((post) => {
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
                            {meta.shortLabel}
                          </p>
                          <h2 className="mt-0.5 text-sm font-bold text-ledger-ink">
                            {post.title}
                          </h2>
                        </div>
                      </div>
                      <StatusBadge status={post.status} />
                    </div>

                    <div className="mt-3 space-y-1 rounded-2xl border border-ledger-border/70 bg-ledger-recessed/70 p-3 text-xs">
                      <p className="font-semibold text-ledger-ink">
                        {post.seller?.fullName}
                        {post.seller?.phone ? (
                          <span className="ml-1.5 font-mono font-semibold tabular-nums text-ledger-secondary">
                            {post.seller.phone}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-ledger-secondary">
                        {post.address}, {post.area}
                      </p>
                      <p className="font-mono font-semibold tabular-nums text-ledger-accentInk">
                        ৳{post.acceptedBid?.pricePerKg}/kg · Est.{" "}
                        {post.estimatedWeightKg} kg
                      </p>
                    </div>

                    {post.status === "BID_ACCEPTED" ||
                    post.status === "PICKUP_IN_PROGRESS" ? (
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        {post.seller?.phone ? (
                          <a
                            href={`tel:${post.seller.phone}`}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink transition active:scale-[0.98]"
                          >
                            <Phone size={14} /> Call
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
                          className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink transition active:scale-[0.98] ${
                            post.seller?.phone ? "" : "col-span-2"
                          }`}
                        >
                          <Navigation size={14} /> Directions
                        </a>
                      </div>
                    ) : null}

                    {post.transaction ? (
                      <div className="mt-3 flex items-center justify-between rounded-2xl border border-ledger-glassBorder bg-ledger-forest/5 px-3.5 py-2.5 text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-ledger-ink">
                          <BadgeCheck size={14} className="text-ledger-accentInk" />{" "}
                          {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-ledger-accentInk">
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
                            Start pickup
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
                          <Banknote size={16} /> Weigh &amp; verify OTP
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
                          <Star size={14} /> Rate seller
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
                        Report issue
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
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

            <div className="flex items-center justify-between rounded-xl bg-ledger-recessed px-3.5 py-2.5">
              <span className="text-xs font-medium text-ledger-secondary">
                Estimated total ({bidPost.estimatedWeightKg} kg)
              </span>
              <span className="font-mono text-base font-bold tabular-nums text-ledger-ink">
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
        title="Complete pickup"
        subtitle={completePost?.title}
      >
        {completePost ? (
          <form onSubmit={handleCompletePickup} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-ledger-recessed p-3">
              <div>
                <p className="text-xs text-ledger-muted">Estimated</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-ledger-secondary">
                  {completePost.estimatedWeightKg} kg
                </p>
              </div>
              <div className="border-l border-ledger-border pl-3">
                <p className="text-xs text-ledger-secondary">On scale</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-ledger-ink">
                  {Number.isFinite(parsedActualWeight) && parsedActualWeight > 0
                    ? `${parsedActualWeight} kg`
                    : "0 kg"}
                </p>
              </div>
            </div>

            <Field
              label="Measured weight (kg)"
              type="number"
              step="0.1"
              min="0.1"
              required
              inputMode="decimal"
              inputClassName="font-mono font-bold tabular-nums"
              value={actualWeightKg}
              onChange={(e) => setActualWeightKg(e.target.value)}
            />

            <div className="rounded-xl bg-ledger-recessed px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-ledger-secondary">
                    Total payout
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-ledger-muted">
                    {Number.isFinite(parsedActualWeight) &&
                    parsedActualWeight > 0
                      ? parsedActualWeight
                      : 0}{" "}
                    kg × ৳{completePost.acceptedBid?.pricePerKg}/kg
                  </p>
                </div>
                <span className="font-mono text-2xl font-bold tabular-nums text-ledger-forest">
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
