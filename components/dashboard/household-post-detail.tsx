"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Home,
  LoaderCircle,
  MapPin,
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
  RatingBottomSheet,
  StatusBadge,
} from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { PostDetailSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import type { WastePostItem } from "@/types/marketplace";

type HouseholdNavTab = "home" | "post" | "orders" | "profile";

export function HouseholdPostDetail({ postId }: { postId: string }) {
  const { user } = useAuth();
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

  const loadPost = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const { response, result } = await apiFetch<{ post: WastePostItem }>(
          `/api/posts/${postId}`,
        );
        if (!response.ok || !result.success || !result.data) {
          setError(result.error?.message ?? "Unable to load listing.");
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

  useForegroundPolling(() => loadPost(false), 15_000, Boolean(postId));

  const handleTabChange = (tab: HouseholdNavTab) => {
    if (tab === "post") {
      router.push("/dashboard/household/post");
      return;
    }
    if (tab === "home") {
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
        description: `Pickup OTP ${result.data.pickupOtp} generated for handover.`,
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
        setActionError(result.error?.message ?? "Unable to cancel listing.");
        return;
      }
      setPost(result.data.post);
      void triggerHaptic("medium");
      showToast({ title: "Listing cancelled", tone: "ochre" });
    } catch {
      setActionError("Connection error. Try again.");
    } finally {
      setActionBusyId(null);
    }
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
      title={post?.title ?? "Listing Details"}
      subtitle={
        post
          ? `${WASTE_CATEGORY_META[post.category].label} · ${post.estimatedWeightKg} kg`
          : "Bid Comparison"
      }
      roleBadge="Seller"
      onRefresh={() => void loadPost(true)}
      refreshing={refreshing}
      activeTab="orders"
      onTabChange={handleTabChange}
      tabs={[
        { id: "home", label: "Home", icon: Home },
        { id: "post", label: "Post", icon: PlusCircle },
        { id: "orders", label: "Orders", icon: Package },
        { id: "profile", label: "Profile", icon: UserIcon },
      ]}
    >
      <div className="space-y-4">
        <Link
          href="/dashboard/household?tab=orders"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-ledger-secondary transition hover:text-ledger-ink"
        >
          <ArrowLeft size={14} /> Back to Orders
        </Link>

        {loading ? (
          <PostDetailSkeleton />
        ) : error || !post ? (
          <Card className="p-6 text-center">
            <p className="text-sm font-semibold text-ledger-crimson">
              {error || "Listing not found."}
            </p>
            <Button
              size="small"
              variant="secondary"
              className="mt-3"
              onClick={() => router.push("/dashboard/household")}
            >
              Return Home
            </Button>
          </Card>
        ) : (
          <>
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ledger-secondary">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          WASTE_CATEGORY_META[post.category].swatchColor,
                      }}
                    />
                    {WASTE_CATEGORY_META[post.category].label} ·{" "}
                    <span className="font-mono tabular-nums text-ledger-ink">
                      {post.estimatedWeightKg} kg
                    </span>
                  </span>
                  <h2 className="mt-1 text-base font-bold text-ledger-ink">
                    {post.title}
                  </h2>
                </div>
                <StatusBadge status={post.status} />
              </div>

              <p className="mt-2 text-xs leading-relaxed text-ledger-secondary">
                {post.description}
              </p>

              <div className="mt-3 space-y-1 rounded-xl border border-ledger-border bg-ledger-recessed/65 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-medium text-ledger-ink">
                  <MapPin size={13} className="shrink-0 text-ledger-forest" />
                  {post.address}, {post.area}
                </p>
                <p className="text-ledger-secondary">
                  Window: {post.pickupWindow}
                </p>
              </div>

              {post.photos.length > 0 ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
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
            </Card>

            {post.pickupOtp &&
            (post.status === "BID_ACCEPTED" ||
              post.status === "PICKUP_IN_PROGRESS") ? (
              <OtpHandoverPassCard
                postId={post.id}
                otp={post.pickupOtp}
                buyerName={
                  acceptedRecycler?.businessName ??
                  acceptedRecycler?.fullName ??
                  "Verified Buyer"
                }
                buyerVerified={acceptedRecycler?.verificationStatus === "VERIFIED"}
                buyerPhone={acceptedRecycler?.phone}
                ratePerKg={post.acceptedBid?.pricePerKg}
                eta={post.acceptedBid?.pickupEta}
                showDetailsLink={false}
              />
            ) : null}

            {post.transaction ? (
              <Card className="border-ledger-forest/35 p-4">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-ledger-forest">
                  Completed Pickup Receipt
                </p>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ledger-secondary">
                      Verified scale weight
                    </span>
                    <span className="font-mono tabular-nums text-ledger-ink">
                      {post.transaction.actualWeightKg} kg
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ledger-secondary">Rate</span>
                    <span className="font-mono tabular-nums text-ledger-ink">
                      ৳{post.transaction.pricePerKg}/kg
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ledger-secondary">Payment method</span>
                    <span className="font-medium text-ledger-ink">
                      {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-ledger-border pt-2 text-sm font-bold">
                    <span className="text-ledger-ink">Total Paid</span>
                    <span className="font-mono tabular-nums text-ledger-forest">
                      ৳{post.transaction.totalAmountBdt}
                    </span>
                  </div>
                </div>
              </Card>
            ) : null}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
                  Recycler Bids ({sortedBids.length})
                </h2>
                <span className="text-[11px] text-ledger-muted">
                  Sorted by ৳/kg &amp; rating
                </span>
              </div>

              {sortedBids.length === 0 ? (
                <EmptyState
                  variant="scale"
                  title="Awaiting nearby bids"
                  description="Verified recyclers inside this area can view your listing and submit ৳/kg offers."
                />
              ) : (
                sortedBids.map((bid, idx) => (
                  <Card
                    key={bid.id}
                    style={
                      idx < 6
                        ? { animationDelay: `${idx * 35}ms` }
                        : undefined
                    }
                    className="eco-fade-up p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-ledger-ink">
                            {bid.recycler?.businessName ??
                              bid.recycler?.fullName}
                          </p>
                          {bid.recycler?.verificationStatus === "VERIFIED" ? (
                            <BadgeCheck size={14} className="text-ledger-forest" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ledger-secondary">
                          <Star
                            size={11}
                            className="fill-ledger-ochre text-ledger-ochre"
                          />
                          <span className="font-mono tabular-nums">
                            {bid.recycler?.ratingCount
                              ? `${bid.recycler.ratingAvg.toFixed(1)} (${bid.recycler.ratingCount})`
                              : "New"}
                          </span>
                          {bid.pickupEta ? `· ETA ${bid.pickupEta}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold tabular-nums text-ledger-ochre">
                          ৳{bid.pricePerKg}/kg
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-ledger-muted">
                          Est. ৳{bid.estimatedTotalBdt}
                        </p>
                      </div>
                    </div>

                    {bid.note ? (
                      <p className="mt-2 rounded-lg border border-ledger-border bg-ledger-recessed/65 px-2.5 py-2 text-xs text-ledger-secondary">
                        {bid.note}
                      </p>
                    ) : null}

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <StatusBadge status={bid.status} />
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
                          Accept Bid
                        </Button>
                      ) : bid.status === "ACCEPTED" && bid.recycler?.phone ? (
                        <a
                          href={`tel:${bid.recycler.phone}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink"
                        >
                          <Phone size={13} className="text-ledger-forest" />
                          {bid.recycler.phone}
                        </a>
                      ) : null}
                    </div>
                  </Card>
                ))
              )}
            </div>

            {actionError ? (
              <p
                role="alert"
                className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2.5 text-xs font-medium text-ledger-crimson"
              >
                {actionError}
              </p>
            ) : null}

            <div className="space-y-2 pt-1">
              {post.status === "OPEN" ? (
                <Button
                  variant="danger"
                  className="w-full"
                  disabled={actionBusyId === post.id}
                  onClick={handleCancelPost}
                >
                  Cancel Listing
                </Button>
              ) : null}

              {post.status === "COMPLETED" &&
              post.acceptedBid &&
              !hasRated ? (
                <Button className="w-full" onClick={() => setRatingOpen(true)}>
                  <Star size={16} /> Rate Recycler (1–5 Stars)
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
                  File a Dispute / Report Issue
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
          "Recycler"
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
    </MobileAppShell>
  );
}
