"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import { BidBottomSheet } from "@/components/community/BidBottomSheet";
import { CommentSheet } from "@/components/community/CommentSheet";
import { FeedPostCard } from "@/components/community/FeedPostCard";
import { FeedPostCardSkeleton } from "@/components/community/FeedSkeleton";
import { LikesSheet } from "@/components/community/LikesSheet";
import { ReportSheet } from "@/components/community/ReportSheet";
import { useLanguage } from "@/components/i18n/language-provider";
import { SmartMinimalHeader } from "@/components/mobile/minimal-header";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { getDashboardPathForRole } from "@/lib/geo";
import { useForegroundPolling } from "@/lib/use-polling";
import { isSignalOnlyEvent, useRealtimeEvents } from "@/lib/use-realtime";
import type {
  CommunityCommentItem,
  CommunityPostItem,
  ReportTargetType,
} from "@/types/community";
import type { MarketRateItem } from "@/types/marketplace";

export function CommunityPostDetailView({ postId }: { postId: string }) {
  const { user, loading: authLoading } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();

  const [post, setPost] = useState<CommunityPostItem | null>(null);
  const [rates, setRates] = useState<MarketRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [lightboxData, setLightboxData] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [likesOpen, setLikesOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    label: string;
  } | null>(null);

  const [bidOpen, setBidOpen] = useState(false);
  const [chatBidId, setChatBidId] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(
        `/login?next=${encodeURIComponent(`/community/posts/${postId}`)}`,
      );
    }
  }, [authLoading, user, postId, router]);

  const loadPost = useCallback(
    async (withSpinner = true) => {
      if (!user) return;
      if (withSpinner) setLoading(true);
      try {
        const [postRes, ratesRes] = await Promise.all([
          apiFetch<{ post: CommunityPostItem }>(`/api/community/posts/${postId}`),
          apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
        ]);
        if (!postRes.response.ok || !postRes.result.success || !postRes.result.data) {
          if (withSpinner) {
            setError(postRes.result.error?.message ?? "Post not found.");
          }
          return;
        }
        setPost(postRes.result.data.post);
        setError("");
        if (ratesRes.response.ok && ratesRes.result.success && ratesRes.result.data) {
          setRates(ratesRes.result.data.rates);
        }
      } catch {
        if (withSpinner) {
          setError("Connection error. Try again.");
        }
      } finally {
        if (withSpinner) setLoading(false);
      }
    },
    [postId, user],
  );

  useEffect(() => {
    if (user) {
      void loadPost(true);
    }
  }, [user, loadPost]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (isSignalOnlyEvent(event)) {
        if (
          event.payload.postId === postId ||
          event.type === "marketplace:bid_message" ||
          event.type === "marketplace:bid_messages_read"
        ) {
          void loadPost(false);
        }
        return;
      }
      if (
        event.type === "community:post_liked" &&
        event.payload.postId === postId
      ) {
        setPost((curr) =>
          curr
            ? {
                ...curr,
                likeCount: event.payload.likeCount,
                viewerHasLiked:
                  event.payload.actorId === user?.id
                    ? event.payload.liked
                    : curr.viewerHasLiked,
              }
            : curr,
        );
      } else if (
        (event.type === "community:post_commented" ||
          event.type === "community:comment_deleted") &&
        event.payload.postId === postId
      ) {
        setPost((curr) =>
          curr ? { ...curr, commentCount: event.payload.commentCount } : curr,
        );
      } else if (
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
    Boolean(user),
  );

  useForegroundPolling(
    () => loadPost(false),
    sseConnected ? 20_000 : 4_000,
    Boolean(user),
  );

  const handleToggleLike = async (target: CommunityPostItem) => {
    const prev = target;
    const nextLiked = !target.viewerHasLiked;
    setPost({
      ...target,
      viewerHasLiked: nextLiked,
      likeCount: Math.max(0, target.likeCount + (nextLiked ? 1 : -1)),
    });
    try {
      const { response, result } = await apiFetch<{
        liked: boolean;
        likeCount: number;
      }>(`/api/community/posts/${target.id}/like`, { method: "POST" });
      if (!response.ok || !result.success || !result.data) throw new Error();
      setPost((curr) =>
        curr && result.data
          ? {
              ...curr,
              viewerHasLiked: result.data.liked,
              likeCount: result.data.likeCount,
            }
          : curr,
      );
    } catch {
      setPost(prev);
      showToast({ title: "Unable to update like.", tone: "danger" });
    }
  };

  const handleToggleSave = async (target: CommunityPostItem) => {
    const prev = target;
    setPost({ ...target, viewerHasSaved: !target.viewerHasSaved });
    try {
      const { response, result } = await apiFetch<{ saved: boolean }>(
        `/api/community/posts/${target.id}/save`,
        { method: "POST" },
      );
      if (!response.ok || !result.success || !result.data) throw new Error();
      showToast({
        title: result.data.saved ? "Saved to bookmarks" : "Removed from saved",
      });
    } catch {
      setPost(prev);
      showToast({ title: "Unable to update bookmark.", tone: "danger" });
    }
  };

  const handleShare = async (target: CommunityPostItem) => {
    const shareUrl = `${window.location.origin}/community/posts/${target.id}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: target.title, url: shareUrl });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
    }
    await navigator.clipboard?.writeText(shareUrl);
    showToast({ title: "Link copied" });
  };

  const handleOpenBid = () => {
    setBidOpen(true);
  };

  const handleCancelPost = async (target: CommunityPostItem) => {
    setCancelBusy(true);
    try {
      const { response, result } = await apiFetch(`/api/posts/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      if (response.ok && result.success) {
        showToast({ title: "Post cancelled", tone: "ochre" });
        router.replace(getDashboardPathForRole(user?.role ?? "HOUSEHOLD"));
      }
    } finally {
      setCancelBusy(false);
    }
  };

  const backHref = user ? getDashboardPathForRole(user.role) : "/login";
  const matchedRate = post
    ? rates.find((r) => r.category === post.category)
    : undefined;

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas md:flex md:items-center md:justify-center md:bg-ledger-recessed md:px-4 md:py-6">
      <div className="mx-auto flex min-h-[100dvh] w-full max-md:max-w-none md:h-[min(860px,calc(100dvh-3rem))] md:min-h-0 md:max-w-[430px] md:overflow-y-auto md:rounded-3xl md:border md:border-ledger-border md:shadow-elevated flex-col bg-ledger-canvas">
        <SmartMinimalHeader
          title={t.community.title}
          subtitle={post?.area ?? user?.area}
          backHref={backHref}
          backLabel="Back to feed"
          showNotifications={Boolean(user)}
        />

        <main className="flex-1 space-y-4 px-4 py-4">
          {authLoading || loading ? (
            <FeedPostCardSkeleton />
          ) : error || !post || !user ? (
            <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-6 text-center shadow-ledger">
              <p className="text-sm font-bold text-ledger-crimson">
                {error || t.household.postNotFound}
              </p>
              <Link
                href={backHref}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-ledger-forest px-5 text-xs font-bold text-ledger-forestInk"
              >
                {lang === "bn" ? "কমিউনিটিতে ফিরুন" : "Back to Community"}
              </Link>
            </div>
          ) : (
            <FeedPostCard
              post={post}
              viewerRole={user.role}
              isVerifiedRecycler={
                user.role === "RECYCLER" &&
                user.recyclerProfile?.verificationStatus === "VERIFIED"
              }
              isSuspended={Boolean(user.isSuspended)}
              marketRate={matchedRate}
              onToggleLike={(p) => void handleToggleLike(p)}
              onToggleSave={(p) => void handleToggleSave(p)}
              onOpenComments={() => setCommentsOpen(true)}
              onOpenLikes={() => setLikesOpen(true)}
              onShare={(p) => void handleShare(p)}
              onReportPost={(p) =>
                setReportTarget({
                  targetType: "POST",
                  targetId: p.id,
                  label: p.title,
                })
              }
              onInspectPhotos={(images, index, title) =>
                setLightboxData({ images, index, title })
              }
              onOpenBid={handleOpenBid}
              onOpenBidChat={(p) => {
                if (p.myBid?.id) setChatBidId(p.myBid.id);
              }}
              onCancelPost={(p) => void handleCancelPost(p)}
              cancelBusy={cancelBusy}
            />
          )}
        </main>
      </div>

      <ImageLightbox
        images={lightboxData?.images ?? []}
        initialIndex={lightboxData ? lightboxData.index : null}
        altPrefix={lightboxData?.title ?? "Waste material"}
        onClose={() => setLightboxData(null)}
      />

      <CommentSheet
        open={commentsOpen}
        post={post}
        viewerId={user?.id ?? ""}
        isSuspended={Boolean(user?.isSuspended)}
        commentBannedUntil={user?.commentBannedUntil ?? null}
        onClose={() => setCommentsOpen(false)}
        onCommentCountChange={(_postId, nextCount) =>
          setPost((curr) => (curr ? { ...curr, commentCount: nextCount } : curr))
        }
        onReportComment={(comment: CommunityCommentItem) =>
          setReportTarget({
            targetType: "COMMENT",
            targetId: comment.id,
            label: comment.body.slice(0, 60),
          })
        }
        onOpenLikes={() => setLikesOpen(true)}
      />

      <LikesSheet
        open={likesOpen}
        post={post}
        viewerId={user?.id ?? ""}
        onClose={() => setLikesOpen(false)}
      />

      <ReportSheet
        open={Boolean(reportTarget)}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />

      <BidBottomSheet
        open={bidOpen}
        post={
          post
            ? {
                id: post.id,
                title: post.title,
                category: post.category,
                estimatedWeightKg: post.estimatedWeightKg,
                topPricePerKg: post.bidSummary.topPricePerKg,
                myBid: post.myBid
                  ? {
                      id: post.myBid.id,
                      pricePerKg: post.myBid.pricePerKg,
                      pickupEta: post.myBid.pickupEta,
                      note: post.myBid.note,
                    }
                  : null,
              }
            : null
        }
        marketRate={matchedRate}
        onClose={() => setBidOpen(false)}
        onSuccess={loadPost}
        onOpenChat={(bidId) => setChatBidId(bidId)}
      />

      <BidChatSheet
        open={Boolean(chatBidId)}
        bidId={chatBidId}
        onClose={() => setChatBidId(null)}
        onMessagesRead={() => void loadPost(false)}
        onRequestUpdateBid={() => {
          setChatBidId(null);
          setBidOpen(true);
        }}
      />
    </div>
  );
}
