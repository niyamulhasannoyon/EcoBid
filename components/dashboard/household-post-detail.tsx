"use client";

import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  PlusCircle,
  Star,
  TrendingUp,
  User as UserIcon,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import { useLanguage } from "@/components/i18n/language-provider";
import { MobileAppShell } from "@/components/mobile/app-shell";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import {
  DisputeBottomSheet,
  OtpHandoverPassCard,
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { PostDetailSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import {
  getCategoryMeta,
  getPaymentMethodLabel,
  getPickupWindowLabel,
} from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type { WastePostItem } from "@/types/marketplace";
import type { BidAdviceResponse, MarketVerdict } from "@/lib/validations/ai";

type HouseholdNavTab = "community" | "post" | "orders" | "profile";

export function HouseholdPostDetail({ postId }: { postId: string }) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [post, setPost] = useState<WastePostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [ratingOpen, setRatingOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [bidAdvice, setBidAdvice] = useState<BidAdviceResponse | null>(null);
  const [bidAdviceBusy, setBidAdviceBusy] = useState(false);
  const [bidAdviceError, setBidAdviceError] = useState("");
  const [chatBidId, setChatBidId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requestedChat = new URLSearchParams(window.location.search).get(
      "chatBidId",
    );
    if (requestedChat) {
      setChatBidId(requestedChat);
    }
  }, []);

  const loadPost = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const { response, result } = await apiFetch<{ post: WastePostItem }>(
          `/api/posts/${postId}`,
        );
        if (!response.ok || !result.success || !result.data) {
          setError(result.error?.message ?? "Unable to load post.");
          return;
        }
        setPost(result.data.post);
        setError("");
      } catch {
        setError("Connection error. Try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [postId],
  );

  useEffect(() => {
    void loadPost();
  }, [loadPost]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (
        (event.type === "community:post_updated" ||
          event.type === "marketplace:bid_created" ||
          event.type === "marketplace:bid_accepted" ||
          event.type === "marketplace:pickup_updated" ||
          event.type === "marketplace:bid_message" ||
          event.type === "marketplace:bid_messages_read") &&
        event.payload.postId === postId
      ) {
        void loadPost(false);
      }
    },
    Boolean(postId),
  );

  useForegroundPolling(
    () => loadPost(false),
    sseConnected ? 20_000 : 4_000,
    Boolean(postId),
  );

  const handleTabChange = (tab: HouseholdNavTab) => {
    if (tab === "post") {
      router.push("/dashboard/household/post");
      return;
    }
    if (tab === "community") {
      router.push("/dashboard/household");
      return;
    }
    router.push(`/dashboard/household?tab=${tab}`);
  };

  const handleAcceptBid = async (bidId: string) => {
    if (!post) return;
    setActionBusyId(bidId);
    setActionError("");
    try {
      const { response, result } = await apiFetch<{
        post: WastePostItem;
        pickupOtp: string;
      }>(`/api/posts/${post.id}/accept-bid`, {
        method: "POST",
        body: JSON.stringify({ bidId }),
      });
      if (!response.ok || !result.success || !result.data) {
        setActionError(result.error?.message ?? "Unable to accept offer.");
        void triggerHaptic("error");
        return;
      }
      setPost(result.data.post);
      void triggerHaptic("success");
      showToast({
        title: "Bid accepted",
        description: `Pickup code ${result.data.pickupOtp} ready.`,
      });
    } catch {
      setActionError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelPost = async () => {
    if (!post) return;
    setActionBusyId(post.id);
    setActionError("");
    try {
      const { response, result } = await apiFetch<{ post: WastePostItem }>(
        `/api/posts/${post.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "CANCELLED" }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        setActionError(result.error?.message ?? "Unable to cancel post.");
        return;
      }
      setPost(result.data.post);
      void triggerHaptic("medium");
      showToast({ title: "Post cancelled", tone: "ochre" });
    } catch {
      setActionError("Connection error. Try again.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCompareOffers = async () => {
    if (!post || bidAdviceBusy) return;
    setBidAdviceBusy(true);
    setBidAdviceError("");
    void triggerHaptic("light");
    try {
      const { response, result } = await apiFetch<BidAdviceResponse>(
        "/api/ai/bid-advice",
        {
          method: "POST",
          body: JSON.stringify({ postId: post.id, lang }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        setBidAdviceError(
          result.error?.message ??
            (lang === "bn"
              ? "এই মুহূর্তে অফার যাচাই করা যাচ্ছে না।"
              : "Could not compare offers right now."),
        );
        return;
      }
      setBidAdvice(result.data);
      void triggerHaptic("success");
    } catch {
      setBidAdviceError(
        lang === "bn"
          ? "সংযোগ ত্রুটি। নিচের অফারগুলো নিজে দেখে নিন।"
          : "Connection error. Please review the offers below.",
      );
    } finally {
      setBidAdviceBusy(false);
    }
  };

  const getVerdictLabel = (verdict: MarketVerdict) => {
    if (verdict === "STRONG_OFFER") {
      return lang === "bn" ? "শক্তিশালী অফার" : "Strong offer";
    }
    if (verdict === "FAIR_OFFER") {
      return lang === "bn" ? "ন্যায্য অফার" : "Fair offer";
    }
    return lang === "bn" ? "অপেক্ষা করুন" : "Wait for more";
  };

  const sortedBids = [...(post?.bids ?? [])].sort((a, b) => {
    if (b.pricePerKg !== a.pricePerKg) return b.pricePerKg - a.pricePerKg;
    const ratingDiff = (b.recycler?.ratingAvg ?? 0) - (a.recycler?.ratingAvg ?? 0);
    if (ratingDiff !== 0) return ratingDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const acceptedRecycler = post?.acceptedBid?.recycler;
  const hasRated = Boolean(
    post?.ratings.some((r) => r.fromUserId === user?.id),
  );

  return (
    <MobileAppShell<HouseholdNavTab>
      title={post?.title ?? "Post details"}
      subtitle={post?.area ?? user?.area}
      onRefresh={() => void loadPost(true)}
      refreshing={refreshing}
      activeTab="orders"
      onTabChange={handleTabChange}
      tabs={[
        { id: "community", label: t.nav.community, icon: Users },
        { id: "post", label: t.nav.post, icon: PlusCircle },
        { id: "orders", label: t.nav.pickups, icon: Package },
        { id: "profile", label: t.nav.profile, icon: UserIcon },
      ]}
    >
      <div className="space-y-6">
        <Link
          href="/dashboard/household?tab=orders"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-ledger-secondary transition hover:text-ledger-ink"
        >
          <ArrowLeft size={14} /> {t.common.back}
        </Link>

        {loading ? (
          <PostDetailSkeleton />
        ) : error || !post ? (
          <div className="rounded-xl bg-ledger-recessed p-6 text-center">
            <p className="text-sm font-semibold text-ledger-crimson">
              {error || "Post not found."}
            </p>
            <Button
              size="small"
              variant="secondary"
              className="mt-3"
              onClick={() => router.push("/dashboard/household")}
            >
              Go home
            </Button>
          </div>
        ) : (
          <>
            <section className="space-y-3 rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: `${WASTE_CATEGORY_META[post.category].swatchColor}16`,
                    }}
                  >
                    <WasteCategoryGlyph category={post.category} size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-ledger-secondary">
                      {getCategoryMeta(post.category, lang).short} ·{" "}
                      <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                        {post.estimatedWeightKg} {t.common.kg}
                      </span>
                    </p>
                    <h2 className="mt-0.5 text-base font-bold text-ledger-ink">
                      {post.title}
                    </h2>
                  </div>
                </div>
                <StatusBadge status={post.status} />
              </div>

              <p className="text-xs leading-relaxed text-ledger-secondary">
                {post.description}
              </p>

              <div className="space-y-1 rounded-2xl border border-ledger-border/70 bg-ledger-recessed/70 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-ledger-ink">
                  <MapPin size={13} className="shrink-0 text-ledger-accentInk" />
                  {post.address}, {post.area}
                </p>
                <p className="text-ledger-secondary">
                  {getPickupWindowLabel(post.pickupWindow, lang)}
                </p>
              </div>

              {post.photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {post.photos.map((src, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setLightboxIndex(i)}
                      className="overflow-hidden rounded-xl border border-ledger-border bg-ledger-recessed transition active:scale-[0.98]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Waste material ${i + 1}`}
                        className="h-24 w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            {post.pickupOtp &&
            (post.status === "BID_ACCEPTED" ||
              post.status === "PICKUP_IN_PROGRESS") ? (
              <OtpHandoverPassCard
                postId={post.id}
                otp={post.pickupOtp}
                buyerName={
                  acceptedRecycler?.businessName ??
                  acceptedRecycler?.fullName ??
                  "Verified buyer"
                }
                buyerVerified={acceptedRecycler?.verificationStatus === "VERIFIED"}
                buyerPhone={acceptedRecycler?.phone}
                ratePerKg={post.acceptedBid?.pricePerKg}
                eta={post.acceptedBid?.pickupEta}
                showDetailsLink={false}
                onOpenChat={
                  post.acceptedBid
                    ? () => setChatBidId(post.acceptedBid!.id)
                    : undefined
                }
                unreadChatCount={post.acceptedBid?.unreadChatCount ?? 0}
              />
            ) : null}

            {post.transaction ? (
              <section className="rounded-xl bg-ledger-recessed p-4">
                <p className="text-xs font-semibold text-ledger-ink">
                  {t.household.completedSummaryTitle}
                </p>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ledger-secondary">
                      {t.household.finalWeightLabel}
                    </span>
                    <span className="font-mono tabular-nums text-ledger-ink">
                      {post.transaction.actualWeightKg} {t.common.kg}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ledger-secondary">
                      {lang === "bn" ? "দর" : "Rate"}
                    </span>
                    <span className="font-mono tabular-nums text-ledger-ink">
                      ৳{post.transaction.pricePerKg}
                      {t.common.perKg}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ledger-secondary">
                      {t.household.paymentMethodLabel}
                    </span>
                    <span className="font-medium text-ledger-ink">
                      {getPaymentMethodLabel(
                        post.transaction.paymentMethod,
                        lang,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-ledger-border pt-2 text-sm font-bold">
                    <span className="text-ledger-ink">
                      {t.household.finalAmountLabel}
                    </span>
                    <span className="font-mono tabular-nums text-ledger-forest">
                      ৳{post.transaction.totalAmountBdt}
                    </span>
                  </div>
                </div>
              </section>
            ) : null}

            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ledger-ink">
                  {t.household.bidsSectionTitle} ({sortedBids.length})
                </h2>

                {post.status === "OPEN" &&
                sortedBids.some((b) => b.status === "PENDING") ? (
                  <button
                    type="button"
                    disabled={bidAdviceBusy}
                    onClick={() => void handleCompareOffers()}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-2.5 text-xs font-semibold text-ledger-ink transition hover:border-ledger-forest/60 hover:bg-ledger-recessed active:scale-95 disabled:opacity-60"
                  >
                    {bidAdviceBusy ? (
                      <LoaderCircle
                        size={13}
                        className="animate-spin text-ledger-forest"
                      />
                    ) : (
                      <TrendingUp size={13} className="text-ledger-forest" />
                    )}
                    <span>
                      {lang === "bn"
                        ? "সেরা অফার যাচাই করুন"
                        : "Compare offers"}
                    </span>
                  </button>
                ) : null}
              </div>

              {bidAdviceError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-ledger-crimson/35 bg-ledger-surface px-3 py-2 text-xs font-medium text-ledger-crimson"
                >
                  {bidAdviceError}
                </p>
              ) : null}

              {post.status === "OPEN" && bidAdvice ? (
                <div className="space-y-2 rounded-2xl border border-ledger-border bg-ledger-surface p-3.5 shadow-ledger">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        bidAdvice.marketVerdict === "STRONG_OFFER"
                          ? "border-ledger-forest/40 bg-ledger-forest/10 text-ledger-accentInk"
                          : bidAdvice.marketVerdict === "FAIR_OFFER"
                            ? "border-ledger-border bg-ledger-recessed text-ledger-ink"
                            : "border-ledger-ochre/40 bg-ledger-ochre/10 text-ledger-ink"
                      }`}
                    >
                      <CheckCircle2 size={11} />
                      {getVerdictLabel(bidAdvice.marketVerdict)}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-ledger-ink">
                    {bidAdvice.headline}
                  </p>
                  <p className="text-xs leading-relaxed text-ledger-secondary">
                    {bidAdvice.summary}
                  </p>
                  {bidAdvice.cautionNote ? (
                    <p className="flex items-start gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-[11px] font-medium text-ledger-ink">
                      <AlertTriangle
                        size={13}
                        className="mt-0.5 shrink-0 text-amber-600"
                      />
                      <span>{bidAdvice.cautionNote}</span>
                    </p>
                  ) : null}
                </div>
              ) : null}

              {sortedBids.length === 0 ? (
                <EmptyState
                  title={t.household.noBidsYet}
                  description=""
                />
              ) : (
                <div className="space-y-3">
                  {sortedBids.map((bid) => {
                    const isRecommended =
                      post.status === "OPEN" &&
                      bidAdvice?.recommendedBidId === bid.id;
                    return (
                    <div
                      key={bid.id}
                      className={`rounded-2xl border bg-ledger-surface p-4 shadow-ledger ${
                        isRecommended
                          ? "border-ledger-forest/60"
                          : "border-ledger-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-bold text-ledger-ink">
                              {bid.recycler?.businessName ??
                                bid.recycler?.fullName}
                            </p>
                            {bid.recycler?.verificationStatus === "VERIFIED" ? (
                              <BadgeCheck
                                size={14}
                                className="text-ledger-accentInk"
                              />
                            ) : null}
                            {isRecommended ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-ledger-forest/40 bg-ledger-forest/10 px-2 py-0.5 text-[10px] font-semibold text-ledger-accentInk">
                                <CheckCircle2 size={10} />
                                {lang === "bn" ? "প্রস্তাবিত" : "Recommended"}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ledger-secondary">
                            <Star
                              size={11}
                              className="fill-amber-400 text-amber-500"
                            />
                            <span className="font-mono tabular-nums">
                              {bid.recycler?.ratingCount
                                ? `${bid.recycler.ratingAvg.toFixed(1)} (${bid.recycler.ratingCount})`
                                : "New"}
                            </span>
                            {bid.pickupEta ? `· ${bid.pickupEta}` : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm font-extrabold tabular-nums text-ledger-accentInk">
                            ৳{bid.pricePerKg}/kg
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-ledger-muted">
                            Est. ৳{bid.estimatedTotalBdt}
                          </p>
                        </div>
                      </div>

                      {bid.note ? (
                        <p className="mt-2.5 rounded-xl bg-ledger-recessed px-3 py-2 text-xs text-ledger-secondary">
                          {bid.note}
                        </p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border/70 pt-3">
                        <StatusBadge status={bid.status} />
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="small"
                            variant="secondary"
                            onClick={() => {
                              void triggerHaptic("light");
                              setChatBidId(bid.id);
                            }}
                          >
                            <MessageCircle size={13} />
                            <span>{t.chat.chatButton}</span>
                            {(bid.unreadChatCount ?? 0) > 0 ? (
                              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                                {(bid.unreadChatCount ?? 0) > 9
                                  ? "9+"
                                  : bid.unreadChatCount}
                              </span>
                            ) : null}
                          </Button>
                          {post.status === "OPEN" && bid.status === "PENDING" ? (
                            <Button
                              size="small"
                              disabled={actionBusyId === bid.id}
                              onClick={() => handleAcceptBid(bid.id)}
                            >
                              {actionBusyId === bid.id ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : (
                                <Check size={14} />
                              )}
                              {t.household.acceptBid}
                            </Button>
                          ) : bid.status === "ACCEPTED" && bid.recycler?.phone ? (
                            <a
                              href={`tel:${bid.recycler.phone}`}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink"
                            >
                              <Phone size={13} />
                              {bid.recycler.phone}
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>

            {actionError ? (
              <p
                role="alert"
                className="rounded-xl border border-ledger-crimson/35 bg-ledger-surface px-3 py-2.5 text-xs font-medium text-ledger-crimson"
              >
                {actionError}
              </p>
            ) : null}

            <div className="space-y-2 border-t border-ledger-border pt-4">
              {post.status === "OPEN" ? (
                <Button
                  variant="danger"
                  className="w-full"
                  disabled={actionBusyId === post.id}
                  onClick={handleCancelPost}
                >
                  {t.household.cancelPost}
                </Button>
              ) : null}

              {post.status === "COMPLETED" &&
              post.acceptedBid &&
              !hasRated ? (
                <Button className="w-full" onClick={() => setRatingOpen(true)}>
                  <Star size={16} /> {t.household.rateRecycler}
                </Button>
              ) : null}

              {post.status === "BID_ACCEPTED" ||
              post.status === "PICKUP_IN_PROGRESS" ||
              post.status === "COMPLETED" ? (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => setDisputeOpen(true)}
                >
                  {t.household.reportDispute}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </div>

      <ImageLightbox
        images={post?.photos ?? []}
        initialIndex={lightboxIndex}
        altPrefix={post?.title ?? "Waste photo"}
        onClose={() => setLightboxIndex(null)}
      />

      <RatingBottomSheet
        open={ratingOpen}
        postId={post?.id ?? null}
        targetName={
          acceptedRecycler?.businessName ??
          acceptedRecycler?.fullName ??
          "Buyer"
        }
        onClose={() => setRatingOpen(false)}
        onSubmitted={() => loadPost()}
      />

      <DisputeBottomSheet
        open={disputeOpen}
        postId={post?.id ?? null}
        postTitle={post?.title ?? ""}
        onClose={() => setDisputeOpen(false)}
        onSubmitted={() => loadPost()}
      />

      <BidChatSheet
        open={Boolean(chatBidId)}
        bidId={chatBidId}
        onClose={() => setChatBidId(null)}
        onMessagesRead={() => void loadPost(false)}
        onOfferAccepted={() => loadPost(false)}
      />
    </MobileAppShell>
  );
}
