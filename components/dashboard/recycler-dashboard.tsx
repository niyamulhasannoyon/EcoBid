"use client";

import {
  BadgeCheck,
  Banknote,
  Gavel,
  LoaderCircle,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
  Star,
  Truck,
  User as UserIcon,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import {
  BidBottomSheet,
  type BidTargetPost,
} from "@/components/community/BidBottomSheet";
import { CommunityFeed } from "@/components/community/CommunityFeed";
import { useLanguage } from "@/components/i18n/language-provider";
import { MobileAppShell } from "@/components/mobile/app-shell";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import {
  DisputeBottomSheet,
  ProfileTab,
  RatingBottomSheet,
  StatusBadge,
  useProfileTabReturnEffect,
} from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListingCardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import {
  getCategoryMeta,
  getPaymentMethodLabel,
  getPickupWindowCompactLabel,
} from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type {
  BidStatus,
  MarketRateItem,
  PaymentMethod,
  PickupTransactionItem,
  RatingItem,
  WasteCategory,
  WastePostItem,
} from "@/types/marketplace";

type RecyclerTab = "community" | "bids" | "pickups" | "profile";

interface RecyclerBidRecord {
  id: string;
  postId: string;
  recyclerId: string;
  pricePerKg: number;
  estimatedTotalBdt: number;
  note: string | null;
  pickupEta: string | null;
  status: BidStatus;
  unreadChatCount?: number;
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
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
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
        {label}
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
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<RecyclerTab>("community");
  const openProfileTab = useCallback(() => setActiveTab("profile"), []);
  useProfileTabReturnEffect(openProfileTab);
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);
  const [pickups, setPickups] = useState<WastePostItem[]>([]);
  const [myBids, setMyBids] = useState<RecyclerBidRecord[]>([]);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
  const [editBidTarget, setEditBidTarget] = useState<BidTargetPost | null>(null);
  const [chatBidId, setChatBidId] = useState<string | null>(null);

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

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [postsRes, bidsRes, ratesRes] = await Promise.all([
        apiFetch<{
          pickups: WastePostItem[];
        }>("/api/posts?limit=1"),
        apiFetch<{ bids: RecyclerBidRecord[] }>("/api/bids"),
        apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
      ]);

      if (postsRes.response.ok && postsRes.result.success && postsRes.result.data) {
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
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const requestedChat = params.get("chatBidId");
    if (tab === "bids" || tab === "pickups" || tab === "profile" || tab === "community") {
      setActiveTab(tab);
    }
    if (requestedChat) {
      setChatBidId(requestedChat);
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

  const rateByCategory = useMemo(() => {
    const map = new Map<WasteCategory, MarketRateItem>();
    for (const r of rates) map.set(r.category, r);
    return map;
  }, [rates]);

  const sortedPickups = useMemo(() => {
    const rank = (status: string) =>
      status === "PICKUP_IN_PROGRESS" ? 0 : status === "BID_ACCEPTED" ? 1 : 2;
    return [...pickups].sort((a, b) => rank(a.status) - rank(b.status));
  }, [pickups]);

  const activePickupsCount = pickups.filter(
    (p) => p.status === "BID_ACCEPTED" || p.status === "PICKUP_IN_PROGRESS",
  ).length;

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
        activeTab === "community"
          ? "ReValue"
          : activeTab === "bids"
            ? t.recycler.myBidsTab
            : activeTab === "pickups"
              ? t.recycler.pickupsTab
              : t.nav.profile
      }
      subtitle={user?.recyclerProfile?.businessName ?? user?.area}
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
        { id: "community", label: t.nav.community, icon: Users },
        {
          id: "bids",
          label: lang === "bn" ? "অফার" : "Bids",
          icon: Gavel,
        },
        {
          id: "pickups",
          label: t.recycler.pickupsTab,
          icon: Truck,
          badge: activePickupsCount,
        },
        { id: "profile", label: t.nav.profile, icon: UserIcon },
      ]}
    >
      {user?.isSuspended ? (
        <div className="mb-3 rounded-2xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3.5 py-2.5 text-xs font-semibold text-ledger-crimson">
          {t.statuses.SUSPENDED}
        </div>
      ) : null}

      {!isVerified ? (
        <div
          className={`mb-3 flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
            verificationStatus === "REJECTED"
              ? "border-ledger-crimson/30 bg-ledger-crimson/10"
              : "border-ledger-ochre/30 bg-ledger-ochre/10"
          }`}
        >
          <p className="text-xs font-bold text-ledger-ink">
            {verificationStatus === "REJECTED"
              ? t.recycler.rejectedNotice
              : t.recycler.pendingNotice}
          </p>
          <StatusBadge status={verificationStatus} />
        </div>
      ) : null}

      <div className={activeTab === "community" ? "block" : "hidden"}>
        <CommunityFeed
          rates={rates}
          refreshSignal={communityRefreshKey}
          onBidSuccess={() => loadData(false)}
        />
      </div>

      {activeTab === "bids" ? (
        <div>
          {loading ? (
            <div>
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </div>
          ) : myBids.length === 0 ? (
            <EmptyState
              title={t.recycler.noBidsTitle}
              description={t.recycler.noBidsDesc}
              action={
                <Button size="small" onClick={() => setActiveTab("community")}>
                  {t.recycler.nearbyTab}
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {myBids.map((bid) => {
                const meta = WASTE_CATEGORY_META[bid.post.category];
                const locMeta = getCategoryMeta(bid.post.category, lang);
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
                            {locMeta.short} ·{" "}
                            <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                              {bid.post.estimatedWeightKg} {t.common.kg}
                            </span>
                          </p>
                          <h2 className="mt-0.5 break-words text-sm font-bold leading-snug text-ledger-ink">
                            {bid.post.title}
                          </h2>
                          <p className="mt-0.5 text-xs text-ledger-secondary">
                            {bid.post.area} ·{" "}
                            {getPickupWindowCompactLabel(bid.post.pickupWindow, lang)}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={bid.status} />
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border/70 pt-3">
                      <div>
                        <p className="font-mono text-sm font-extrabold tabular-nums text-ledger-ink">
                          ৳{bid.pricePerKg}
                          {t.common.perKg}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-ledger-muted">
                          ~৳{bid.estimatedTotalBdt}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => {
                            void triggerHaptic("light");
                            setChatBidId(bid.id);
                          }}
                        >
                          <MessageCircle size={14} />
                          <span>{t.chat.chatButton}</span>
                          {(bid.unreadChatCount ?? 0) > 0 ? (
                            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                              {(bid.unreadChatCount ?? 0) > 9
                                ? "9+"
                                : bid.unreadChatCount}
                            </span>
                          ) : null}
                        </Button>
                        {bid.status === "PENDING" ? (
                          <>
                            <Button
                              size="small"
                              variant="secondary"
                              onClick={() =>
                                setEditBidTarget({
                                  id: bid.post.id,
                                  title: bid.post.title,
                                  category: bid.post.category,
                                  estimatedWeightKg: bid.post.estimatedWeightKg,
                                  myBid: {
                                    id: bid.id,
                                    pricePerKg: bid.pricePerKg,
                                    pickupEta: bid.pickupEta,
                                    note: bid.note,
                                  },
                                })
                              }
                            >
                              {t.recycler.updateBid}
                            </Button>
                            <Button
                              size="small"
                              variant="danger"
                              disabled={actionBusyId === bid.id}
                              onClick={() => handleWithdrawBid(bid.id)}
                            >
                              {actionBusyId === bid.id ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : null}
                              {t.recycler.withdrawBid}
                            </Button>
                          </>
                        ) : bid.status === "ACCEPTED" ? (
                          <Button
                            size="small"
                            onClick={() => setActiveTab("pickups")}
                          >
                            {t.recycler.pickupsTab}
                          </Button>
                        ) : null}
                      </div>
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
              title={t.recycler.noPickupsTitle}
              description={t.recycler.noPickupsDesc}
            />
          ) : (
            <div className="space-y-3">
              {sortedPickups.map((post) => {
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
                            {locMeta.short}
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
                      <div
                        className={`mt-2.5 grid gap-2 ${
                          post.acceptedBid ? "grid-cols-3" : "grid-cols-2"
                        }`}
                      >
                        {post.seller?.phone ? (
                          <a
                            href={`tel:${post.seller.phone}`}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-surface px-2.5 text-xs font-semibold text-ledger-ink transition active:scale-[0.98]"
                          >
                            <Phone size={14} className="shrink-0" />
                            <span className="truncate">{t.recycler.callSeller}</span>
                          </a>
                        ) : null}
                        {post.acceptedBid ? (
                          <button
                            type="button"
                            onClick={() => {
                              void triggerHaptic("light");
                              setChatBidId(post.acceptedBid!.id);
                            }}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-ledger-glassBorder bg-ledger-forest/10 px-2.5 text-xs font-semibold text-ledger-accentInk transition active:scale-[0.98]"
                          >
                            <MessageCircle size={14} className="shrink-0" />
                            <span className="truncate">{t.chat.chatButton}</span>
                            {(post.acceptedBid.unreadChatCount ?? 0) > 0 ? (
                              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                                {(post.acceptedBid.unreadChatCount ?? 0) > 9
                                  ? "9+"
                                  : post.acceptedBid.unreadChatCount}
                              </span>
                            ) : null}
                          </button>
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
                          className={`inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-surface px-2.5 text-xs font-semibold text-ledger-ink transition active:scale-[0.98] ${
                            !post.seller?.phone && !post.acceptedBid ? "col-span-2" : ""
                          }`}
                        >
                          <Navigation size={14} className="shrink-0" />
                          <span className="truncate">{t.recycler.directions}</span>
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
                            className="px-2 text-center leading-tight"
                          >
                            {actionBusyId === post.id ? (
                              <LoaderCircle size={14} className="shrink-0 animate-spin" />
                            ) : (
                              <Truck size={14} className="shrink-0" />
                            )}
                            {t.recycler.startPickup}
                          </Button>
                          <Button
                            size="small"
                            onClick={() => openCompleteModal(post)}
                            className="px-2 text-center leading-tight"
                          >
                            <Banknote size={14} className="shrink-0" /> {t.recycler.completePickup}
                          </Button>
                        </div>
                      ) : null}

                      {post.status === "PICKUP_IN_PROGRESS" ? (
                        <Button
                          className="w-full"
                          onClick={() => openCompleteModal(post)}
                        >
                          <Banknote size={16} /> {t.recycler.completePickup}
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
                              name: post.seller?.fullName ?? t.roles.HOUSEHOLD,
                            })
                          }
                        >
                          <Star size={14} /> {t.recycler.rateSeller}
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
                        {t.household.reportDispute}
                      </Button>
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

      <BottomSheet
        open={Boolean(completePost)}
        onClose={() => setCompletePost(null)}
        title={t.recycler.completeSheetTitle}
        subtitle={completePost?.title}
      >
        {completePost ? (
          <form onSubmit={handleCompletePickup} className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="actual-weight-input"
                  className="text-xs font-semibold text-ledger-secondary"
                >
                  {t.recycler.actualWeightLabel}
                </label>
                <span className="font-mono text-xs tabular-nums text-ledger-muted">
                  ~{completePost.estimatedWeightKg} {t.common.kg}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease weight"
                  onClick={() => {
                    void triggerHaptic("light");
                    const curr = Number(actualWeightKg) || 0;
                    setActualWeightKg(
                      String(Math.max(0.5, Math.round((curr - 0.5) * 10) / 10)),
                    );
                  }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-recessed text-ledger-ink transition active:scale-95"
                >
                  <Minus size={16} />
                </button>
                <input
                  id="actual-weight-input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  inputMode="decimal"
                  value={actualWeightKg}
                  onChange={(e) => setActualWeightKg(e.target.value)}
                  className="h-12 min-w-0 flex-1 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-center font-mono text-lg font-extrabold tabular-nums text-ledger-ink outline-none focus:border-ledger-forest focus:ring-4 focus:ring-ledger-ringFocus"
                />
                <button
                  type="button"
                  aria-label="Increase weight"
                  onClick={() => {
                    void triggerHaptic("light");
                    const curr = Number(actualWeightKg) || 0;
                    setActualWeightKg(
                      String(Math.round((curr + 0.5) * 10) / 10),
                    );
                  }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-recessed text-ledger-ink transition active:scale-95"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-ledger-recessed px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-ledger-secondary">
                    Payable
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
                {t.recycler.paymentMethodLabel}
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
                      {getPaymentMethodLabel(method, lang)}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div key={otpShakeKey} className={otpShakeKey > 0 ? "eco-shake" : ""}>
              <SegmentedOtpInput
                value={pickupOtp}
                onChange={setPickupOtp}
                label={t.recycler.otpLabel}
              />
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
                  <LoaderCircle size={16} className="animate-spin" />{" "}
                  {t.recycler.completing}
                </>
              ) : (
                `${t.recycler.confirmCompletion} · ৳${finalPayoutBdt}`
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

      <BidBottomSheet
        open={Boolean(editBidTarget)}
        post={editBidTarget}
        marketRate={
          editBidTarget ? rateByCategory.get(editBidTarget.category) : undefined
        }
        onClose={() => setEditBidTarget(null)}
        onSuccess={() => loadData(false)}
        onOpenChat={(bidId) => setChatBidId(bidId)}
      />

      <BidChatSheet
        open={Boolean(chatBidId)}
        bidId={chatBidId}
        onClose={() => setChatBidId(null)}
        onMessagesRead={() => void loadData(false)}
        onRequestUpdateBid={(thread) => {
          setChatBidId(null);
          setEditBidTarget({
            id: thread.postId,
            title: thread.post.title,
            category: thread.post.category,
            estimatedWeightKg: thread.post.estimatedWeightKg,
            myBid: {
              id: thread.bidId,
              pricePerKg: thread.pricePerKg,
              pickupEta: thread.pickupEta,
              note: thread.bidNote,
            },
          });
        }}
      />
    </MobileAppShell>
  );
}
