"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Home,
  KeyRound,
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
import { triggerHaptic } from "@/lib/native";
import type { WastePostItem } from "@/types/marketplace";

type HouseholdNavTab = "home" | "post" | "orders" | "profile";

export function HouseholdPostDetail({ postId }: { postId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [post, setPost] = useState<WastePostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [ratingOpen, setRatingOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);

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
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[#A1A1AA] transition hover:text-[#FAFAFA]"
        >
          <ArrowLeft size={14} /> Back to Orders
        </Link>

        {loading ? (
          <Card className="p-6 text-center text-xs text-[#A1A1AA]">
            Loading listing details...
          </Card>
        ) : error || !post ? (
          <Card className="p-6 text-center">
            <p className="text-sm font-medium text-[#F43F5E]">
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
                  <span className="text-[11px] font-medium text-[#10B981]">
                    {WASTE_CATEGORY_META[post.category].label} ·{" "}
                    <span className="font-mono tabular-nums">
                      {post.estimatedWeightKg} kg
                    </span>
                  </span>
                  <h2 className="mt-0.5 text-base font-semibold text-[#FAFAFA]">
                    {post.title}
                  </h2>
                </div>
                <StatusBadge status={post.status} />
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                {post.description}
              </p>

              <div className="mt-3 space-y-1 rounded-xl border border-[#27272A] bg-[#09090B] p-3 text-xs">
                <p className="flex items-center gap-1.5 text-[#FAFAFA]">
                  <MapPin size={13} className="shrink-0 text-[#10B981]" />
                  {post.address}, {post.area}
                </p>
                <p className="text-[#A1A1AA]">Window: {post.pickupWindow}</p>
              </div>

              {post.photos.length > 0 ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {post.photos.map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={i}
                      src={src}
                      alt={`Waste material ${i + 1}`}
                      className="h-24 w-full rounded-xl border border-[#27272A] object-cover"
                    />
                  ))}
                </div>
              ) : null}
            </Card>

            {post.pickupOtp &&
            (post.status === "BID_ACCEPTED" ||
              post.status === "PICKUP_IN_PROGRESS") ? (
              <Card className="border-[#10B981]/50 bg-[#121215] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
                      <KeyRound size={14} /> 4-Digit Pickup OTP
                    </p>
                    <p className="mt-1 text-xs text-[#A1A1AA]">
                      Share this code only after weighing on scale & receiving payment.
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl border border-[#10B981]/50 bg-[#09090B] px-3.5 py-2.5 text-center">
                    <span className="font-mono text-2xl font-bold tracking-[0.28em] tabular-nums text-[#10B981]">
                      {post.pickupOtp}
                    </span>
                  </div>
                </div>

                {acceptedRecycler ? (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#27272A] pt-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-[#FAFAFA]">
                          {acceptedRecycler.businessName ??
                            acceptedRecycler.fullName}
                        </p>
                        {acceptedRecycler.verificationStatus === "VERIFIED" ? (
                          <BadgeCheck size={13} className="shrink-0 text-[#10B981]" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                        Agreed ৳{post.acceptedBid?.pricePerKg}/kg
                        {post.acceptedBid?.pickupEta
                          ? ` · ETA ${post.acceptedBid.pickupEta}`
                          : ""}
                      </p>
                    </div>
                    {acceptedRecycler.phone ? (
                      <a
                        href={`tel:${acceptedRecycler.phone}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#10B981] bg-[#10B981] px-3.5 text-xs font-semibold text-[#09090B] transition active:scale-[0.98]"
                      >
                        <Phone size={14} /> Call Buyer
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            ) : null}

            {post.transaction ? (
              <Card className="border-[#10B981]/30 p-4">
                <p className="text-xs font-semibold text-[#10B981]">
                  Completed Pickup Receipt
                </p>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#A1A1AA]">Verified scale weight</span>
                    <span className="font-mono tabular-nums text-[#FAFAFA]">
                      {post.transaction.actualWeightKg} kg
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A1A1AA]">Rate</span>
                    <span className="font-mono tabular-nums text-[#FAFAFA]">
                      ৳{post.transaction.pricePerKg}/kg
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#A1A1AA]">Payment method</span>
                    <span className="text-[#FAFAFA]">
                      {PAYMENT_METHOD_LABELS[post.transaction.paymentMethod]}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#27272A] pt-2 text-sm font-semibold">
                    <span>Total Paid</span>
                    <span className="font-mono tabular-nums text-[#10B981]">
                      ৳{post.transaction.totalAmountBdt}
                    </span>
                  </div>
                </div>
              </Card>
            ) : null}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Recycler Bids ({sortedBids.length})
                </h2>
                <span className="text-[11px] text-[#A1A1AA]">
                  Sorted by ৳/kg & rating
                </span>
              </div>

              {sortedBids.length === 0 ? (
                <Card className="p-4 text-xs text-[#A1A1AA]">
                  No bids yet. Verified nearby recyclers can see your listing and submit ৳/kg offers here.
                </Card>
              ) : (
                sortedBids.map((bid) => (
                  <Card key={bid.id} className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-[#FAFAFA]">
                            {bid.recycler?.businessName ??
                              bid.recycler?.fullName}
                          </p>
                          {bid.recycler?.verificationStatus === "VERIFIED" ? (
                            <BadgeCheck size={14} className="text-[#10B981]" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                          <Star
                            size={11}
                            className="fill-[#10B981] text-[#10B981]"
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
                        <p className="font-mono text-sm font-semibold tabular-nums text-[#10B981]">
                          ৳{bid.pricePerKg}/kg
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                          Est. ৳{bid.estimatedTotalBdt}
                        </p>
                      </div>
                    </div>

                    {bid.note ? (
                      <p className="mt-2 rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 py-2 text-xs text-[#A1A1AA]">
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
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#1A1A1F] px-3 text-xs font-medium text-[#FAFAFA]"
                        >
                          <Phone size={13} className="text-[#10B981]" />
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
                className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs text-[#F43F5E]"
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

              {(post.status === "BID_ACCEPTED" ||
                post.status === "PICKUP_IN_PROGRESS" ||
                post.status === "COMPLETED") ? (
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
