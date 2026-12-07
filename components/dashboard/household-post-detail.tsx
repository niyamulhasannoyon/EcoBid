"use client";

import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Coins,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  PlusCircle,
  Star,
  Truck,
  User as UserIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import { useLanguage } from "@/components/i18n/language-provider";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { MobileAppShell } from "@/components/mobile/app-shell";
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
import { VEHICLE_TYPE_LABELS } from "@/lib/constants";
import { getCategoryMeta, getPickupWindowLabel } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type { PostStatus, WastePostItem } from "@/types/marketplace";

type HouseholdNavTab = "community" | "post" | "orders" | "rewards" | "profile";

function getStepIndex(status: PostStatus): number {
  switch (status) {
    case "OPEN":
      return 0;
    case "COLLECTOR_ASSIGNED":
      return 1;
    case "PICKUP_IN_PROGRESS":
      return 2;
    case "COLLECTED":
    case "RECEIVED_AT_HUB":
      return 3;
    case "COMPLETED":
      return 4;
    default:
      return 0;
  }
}

export function HouseholdPostDetail({ postId }: { postId: string }) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [post, setPost] = useState<WastePostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const loadPost = useCallback(
    async (withSpinner = false) => {
      if (withSpinner) setLoading(true);
      try {
        const { response, result } = await apiFetch<{ post: WastePostItem }>(
          `/api/posts/${encodeURIComponent(postId)}`,
        );
        if (!response.ok || !result.success || !result.data) {
          setError(result.error?.message ?? t.household.postNotFound);
          return;
        }
        setPost(result.data.post);
        setError("");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [postId, t.household.postNotFound],
  );

  useEffect(() => {
    void loadPost(true);
  }, [loadPost]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (
        (event.type === "marketplace:pickup_claimed" ||
          event.type === "marketplace:pickup_updated" ||
          event.type === "marketplace:hub_verified" ||
          event.type === "marketplace:pickup_message" ||
          event.type === "marketplace:pickup_messages_read") &&
        event.payload.postId === postId
      ) {
        void loadPost(false);
      }
    },
    Boolean(user),
  );

  useForegroundPolling(
    () => loadPost(false),
    sseConnected ? 20_000 : 5_000,
    Boolean(user),
  );

  const handleCancelPost = async () => {
    if (!post || cancelBusy) return;
    setCancelBusy(true);
    try {
      const { response, result } = await apiFetch<{ post: WastePostItem }>(
        `/api/posts/${post.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "CANCELLED" }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        showToast({
          title: result.error?.message ?? "Unable to cancel listing.",
          tone: "danger",
        });
        return;
      }
      void triggerHaptic("medium");
      showToast({ title: t.household.postCancelled, tone: "ochre" });
      setPost(result.data.post);
    } finally {
      setCancelBusy(false);
    }
  };

  const navItems: Array<{
    id: HouseholdNavTab;
    label: string;
    icon: typeof Package;
  }> = [
    { id: "community", label: t.nav.feed, icon: Package },
    { id: "post", label: t.nav.post, icon: PlusCircle },
    { id: "orders", label: t.nav.myPosts, icon: CheckCircle2 },
    { id: "profile", label: t.nav.profile, icon: UserIcon },
  ];

  const handleNavChange = (tab: HouseholdNavTab) => {
    if (tab === "post") {
      router.push("/dashboard/household/post");
      return;
    }
    router.push(`/dashboard/household?tab=${tab}`);
  };

  const steps = [
    t.household.stepperOpen,
    t.household.stepperAssigned,
    t.household.stepperOnTheWay,
    t.household.stepperCollected,
    t.household.stepperHubVerified,
  ];
  const currentStep = post ? getStepIndex(post.status) : 0;
  const alreadyRated = Boolean(
    post?.ratings.some((r) => r.fromUserId === user?.id),
  );

  return (
    <MobileAppShell<HouseholdNavTab>
      title={t.household.dashboardTitle}
      tabs={navItems}
      activeTab="orders"
      onTabChange={handleNavChange}
      onRefresh={() => {
        setRefreshing(true);
        void loadPost(false);
      }}
      refreshing={refreshing}
    >
      <div className="space-y-4 pb-8">
        <Link
          href="/dashboard/household?tab=orders"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ledger-secondary hover:text-ledger-ink"
        >
          <ArrowLeft size={14} />
          {t.common.back}
        </Link>

        {loading ? (
          <PostDetailSkeleton />
        ) : error || !post ? (
          <EmptyState
            title={t.household.postNotFound}
            description={error || "This listing could not be loaded."}
          />
        ) : (
          <>
            {/* Main Listing Summary */}
            <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-ledger-recessed px-2.5 py-0.5 text-[11px] font-bold text-ledger-ink">
                    <WasteCategoryGlyph category={post.category} size={12} />
                    {getCategoryMeta(post.category, lang).label}
                  </span>
                  <StatusBadge status={post.status} />
                </div>
                <span className="font-mono text-xs font-bold text-ledger-ink tabular-nums">
                  {post.estimatedWeightKg} kg
                </span>
              </div>

              <h1 className="mt-2.5 text-lg font-extrabold tracking-tight text-ledger-ink">
                {post.title}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-ledger-secondary">
                {post.description}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-ledger-border bg-ledger-recessed/60 p-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ledger-muted">
                    {t.household.estimatedValueLabel}
                  </p>
                  <p className="font-mono text-sm font-extrabold text-ledger-ink tabular-nums">
                    ৳{post.estimatedValueBdt ?? 0}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ledger-muted">
                    {t.household.estimatedPointsLabel}
                  </p>
                  <p className="font-mono text-sm font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                    +{post.estimatedHouseholdPoints ?? 0} {t.rewards.pointsUnit}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ledger-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} />
                  {post.address}
                </span>
                <span>· {getPickupWindowLabel(post.pickupWindow, lang)}</span>
              </div>

              {post.photos.length > 0 ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {post.photos.map((photo, idx) => (
                    <button
                      key={photo}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="aspect-square overflow-hidden rounded-2xl border border-ledger-border"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo}
                        alt={post.title}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            {/* Live Status Stepper */}
            {post.status !== "CANCELLED" ? (
              <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger">
                <div className="flex items-center justify-between gap-1">
                  {steps.map((label, idx) => {
                    const done = idx <= currentStep;
                    return (
                      <div
                        key={label}
                        className="flex flex-1 flex-col items-center text-center"
                      >
                        <div
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                            done
                              ? "bg-ledger-forest text-white"
                              : "bg-ledger-recessed text-ledger-muted"
                          }`}
                        >
                          {done ? <Check size={12} /> : idx + 1}
                        </div>
                        <span
                          className={`mt-1 text-[9px] font-semibold leading-tight ${
                            done ? "text-ledger-ink" : "text-ledger-muted"
                          }`}
                        >
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {/* Pickup OTP Pass */}
            {(post.status === "COLLECTOR_ASSIGNED" ||
              post.status === "PICKUP_IN_PROGRESS") &&
            post.pickupOtp ? (
              <OtpHandoverPassCard
                postId={post.id}
                title={post.title}
                otp={post.pickupOtp}
                buyerName={
                  post.assignedCollector?.businessName ??
                  post.assignedCollector?.fullName ??
                  t.roles.COLLECTOR
                }
                buyerVerified={
                  post.assignedCollector?.verificationStatus === "VERIFIED"
                }
                buyerPhone={post.assignedCollector?.phone}
                ratePerKg={post.estimatedRateBdt}
                onOpenChat={() => setChatOpen(true)}
                unreadChatCount={post.unreadChatCount ?? 0}
              />
            ) : null}

            {/* Assigned Collector Card or Awaiting Collector */}
            {post.assignedCollector ? (
              <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ledger-muted">
                  {t.household.assignedCollectorTitle}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold text-ledger-ink">
                        {post.assignedCollector.businessName ??
                          post.assignedCollector.fullName}
                      </p>
                      {post.assignedCollector.verificationStatus ===
                      "VERIFIED" ? (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-ledger-forest" />
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ledger-muted">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {post.assignedCollector.ratingAvg.toFixed(1)}
                      </span>
                      {post.assignedCollector.vehicleType ? (
                        <span className="inline-flex items-center gap-1">
                          <Truck size={12} />
                          {VEHICLE_TYPE_LABELS[post.assignedCollector.vehicleType]}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setChatOpen(true)}
                  >
                    <MessageCircle size={15} />
                    {t.chat.chatButton}
                    {(post.unreadChatCount ?? 0) > 0 ? (
                      <span className="ml-1 rounded-full bg-ledger-forest px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {post.unreadChatCount}
                      </span>
                    ) : null}
                  </Button>
                  {post.assignedCollector.phone ? (
                    <a
                      href={`tel:${post.assignedCollector.phone}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-ledger-forest px-4 text-xs font-bold text-white"
                    >
                      <Phone size={15} />
                      {t.household.callBuyer}
                    </a>
                  ) : null}
                </div>
              </section>
            ) : post.status === "OPEN" ? (
              <section className="rounded-3xl border border-dashed border-ledger-border bg-ledger-surface p-5 text-center">
                <Truck className="mx-auto h-7 w-7 text-ledger-forest" />
                <h3 className="mt-2 text-sm font-bold text-ledger-ink">
                  {t.household.awaitingCollectorTitle}
                </h3>
                <p className="mt-1 text-xs text-ledger-muted">
                  {t.household.awaitingCollectorDesc}
                </p>
              </section>
            ) : null}

            {/* Collection Summary */}
            {post.collectionRecord ? (
              <section className="rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="flex items-center gap-2">
                  <Coins className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-extrabold text-ledger-ink">
                    {t.household.completedSummaryTitle}
                  </h3>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-ledger-muted">
                      {t.household.finalWeightLabel}
                    </dt>
                    <dd className="font-mono font-bold text-ledger-ink">
                      {post.collectionRecord.actualWeightKg} kg
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ledger-muted">
                      {t.household.finalAmountLabel}
                    </dt>
                    <dd className="font-mono font-bold text-ledger-ink">
                      ৳{post.collectionRecord.totalValueBdt}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ledger-muted">
                      {t.household.pointsAwardedLabel}
                    </dt>
                    <dd className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      +{post.collectionRecord.householdPointsAwarded}{" "}
                      {t.rewards.pointsUnit}
                    </dd>
                  </div>
                </dl>
              </section>
            ) : null}

            {/* Post-Collection / Cancel Actions */}
            <div className="flex flex-wrap gap-2">
              {(post.status === "OPEN" ||
                post.status === "COLLECTOR_ASSIGNED") && (
                <Button
                  variant="danger"
                  className="flex-1"
                  disabled={cancelBusy}
                  onClick={() => void handleCancelPost()}
                >
                  {t.household.cancelPost}
                </Button>
              )}

              {(post.status === "COLLECTED" || post.status === "COMPLETED") &&
                !alreadyRated && (
                  <Button
                    className="flex-1"
                    onClick={() => setRatingOpen(true)}
                  >
                    <Star size={15} />
                    {t.household.rateCollector}
                  </Button>
                )}

              {post.assignedCollector && (
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setDisputeOpen(true)}
                >
                  <AlertTriangle size={15} />
                  {t.household.reportDispute}
                </Button>
              )}
            </div>
          </>
        )}
      </div>

      <BidChatSheet
        open={chatOpen}
        postId={post?.id ?? null}
        onClose={() => setChatOpen(false)}
        onMessagesRead={() => void loadPost(false)}
      />

      {post ? (
        <>
          <RatingBottomSheet
            open={ratingOpen}
            postId={post.id}
            targetName={
              post.assignedCollector?.businessName ??
              post.assignedCollector?.fullName ??
              "Collector"
            }
            onClose={() => setRatingOpen(false)}
            onSubmitted={() => void loadPost(false)}
          />
          <DisputeBottomSheet
            open={disputeOpen}
            postId={post.id}
            postTitle={post.title}
            onClose={() => setDisputeOpen(false)}
            onSubmitted={() => void loadPost(false)}
          />
          <ImageLightbox
            images={post.photos}
            initialIndex={lightboxIndex}
            altPrefix={post.title}
            onClose={() => setLightboxIndex(null)}
          />
        </>
      ) : null}
    </MobileAppShell>
  );
}
