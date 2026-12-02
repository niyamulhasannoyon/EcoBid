"use client";

import { ArrowUp, LoaderCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { CommentSheet } from "@/components/community/CommentSheet";
import { FeedFilters } from "@/components/community/FeedFilters";
import { FeedPostCard } from "@/components/community/FeedPostCard";
import { FeedSkeleton } from "@/components/community/FeedSkeleton";
import { ReportSheet } from "@/components/community/ReportSheet";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, TextareaField } from "@/components/ui/field";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { FEED_POLL_INTERVAL_MS } from "@/lib/community-config";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import type {
  CommunityCommentItem,
  CommunityPostItem,
  FeedSort,
  ReportTargetType,
} from "@/types/community";
import type { MarketRateItem, WasteCategory } from "@/types/marketplace";

interface CommunityFeedProps {
  rates: MarketRateItem[];
  onBidSuccess?: () => Promise<void> | void;
  onPostCancelled?: () => Promise<void> | void;
  refreshSignal?: number;
}

export function CommunityFeed({
  rates,
  onBidSuccess,
  onPostCancelled,
  refreshSignal = 0,
}: CommunityFeedProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [posts, setPosts] = useState<CommunityPostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [newPostsAvailable, setNewPostsAvailable] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState<WasteCategory | "ALL">("ALL");
  const [sort, setSort] = useState<FeedSort>("newest");
  const [myAreaOnly, setMyAreaOnly] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  // Modals / Sheets
  const [lightboxData, setLightboxData] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);
  const [commentPost, setCommentPost] = useState<CommunityPostItem | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    label: string;
  } | null>(null);

  // Bid BottomSheet (for Verified Recyclers)
  const [bidPost, setBidPost] = useState<CommunityPostItem | null>(null);
  const [pricePerKg, setPricePerKg] = useState("");
  const [pickupEta, setPickupEta] = useState("Within 2 hours");
  const [bidNote, setBidNote] = useState("");
  const [bidBusy, setBidBusy] = useState(false);
  const [bidError, setBidError] = useState("");
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);

  // Infinite scroll & pull-to-refresh refs
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 280);
    return () => window.clearTimeout(id);
  }, [searchQuery]);

  const rateByCategory = useMemo(() => {
    const map = new Map<WasteCategory, MarketRateItem>();
    for (const r of rates) map.set(r.category, r);
    return map;
  }, [rates]);

  const buildFeedParams = useCallback(
    (cursor?: string, limit = 12) => {
      const params = new URLSearchParams();
      params.set("limit", String(limit));
      params.set("sort", sort);
      params.set("status", onlyOpen ? "OPEN" : "ALL");
      if (category !== "ALL") params.set("category", category);
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (myAreaOnly && user?.area) params.set("area", user.area);
      if (savedOnly) params.set("saved", "true");
      if (cursor) params.set("cursor", cursor);
      return params.toString();
    },
    [sort, onlyOpen, category, debouncedQuery, myAreaOnly, user?.area, savedOnly],
  );

  const loadFeed = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      if (opts?.isRefresh) setPullRefreshing(true);
      try {
        const { response, result } = await apiFetch<{
          posts: CommunityPostItem[];
          nextCursor: string | null;
        }>(`/api/community/posts?${buildFeedParams()}`);

        if (response.ok && result.success && result.data) {
          setPosts(result.data.posts);
          setNextCursor(result.data.nextCursor);
          setNewPostsAvailable(0);
        }
      } finally {
        setLoading(false);
        setPullRefreshing(false);
      }
    },
    [buildFeedParams],
  );

  useEffect(() => {
    setLoading(true);
    void loadFeed();
  }, [loadFeed, refreshSignal]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const { response, result } = await apiFetch<{
        posts: CommunityPostItem[];
        nextCursor: string | null;
      }>(`/api/community/posts?${buildFeedParams(nextCursor)}`);

      if (response.ok && result.success && result.data) {
        const incoming = result.data.posts;
        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
        });
        setNextCursor(result.data.nextCursor);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, buildFeedParams]);

  // Infinite scroll IntersectionObserver
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !nextCursor) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "220px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [nextCursor, loadMore]);

  // Foreground polling every 15s: count new unseen posts instead of auto-jumping
  const checkForNewPosts = useCallback(async () => {
    if (loading || posts.length === 0 || sort !== "newest") return;
    const { response, result } = await apiFetch<{
      posts: CommunityPostItem[];
    }>(`/api/community/posts?${buildFeedParams(undefined, 10)}`);

    if (!response.ok || !result.success || !result.data) return;
    const existingIds = new Set(posts.map((p) => p.id));
    const unseenCount = result.data.posts.filter(
      (p) => !existingIds.has(p.id),
    ).length;
    if (unseenCount > 0) {
      setNewPostsAvailable(unseenCount);
    }
  }, [loading, posts, sort, buildFeedParams]);

  useForegroundPolling(checkForNewPosts, FEED_POLL_INTERVAL_MS, true);

  const handleToggleLike = async (target: CommunityPostItem) => {
    const prevSnapshot = target;
    const nextLiked = !target.viewerHasLiked;
    const nextCount = Math.max(0, target.likeCount + (nextLiked ? 1 : -1));

    setPosts((prev) =>
      prev.map((p) =>
        p.id === target.id
          ? { ...p, viewerHasLiked: nextLiked, likeCount: nextCount }
          : p,
      ),
    );

    try {
      const { response, result } = await apiFetch<{
        liked: boolean;
        likeCount: number;
      }>(`/api/community/posts/${target.id}/like`, { method: "POST" });

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.error?.message ?? "Unable to update like.");
      }

      setPosts((prev) =>
        prev.map((p) =>
          p.id === target.id && result.data
            ? {
                ...p,
                viewerHasLiked: result.data.liked,
                likeCount: result.data.likeCount,
              }
            : p,
        ),
      );
    } catch (err) {
      setPosts((prev) =>
        prev.map((p) => (p.id === target.id ? prevSnapshot : p)),
      );
      showToast({
        title: err instanceof Error ? err.message : "Could not update like.",
        tone: "danger",
      });
    }
  };

  const handleToggleSave = async (target: CommunityPostItem) => {
    const prevSnapshot = target;
    const nextSaved = !target.viewerHasSaved;

    setPosts((prev) =>
      prev
        .map((p) =>
          p.id === target.id ? { ...p, viewerHasSaved: nextSaved } : p,
        )
        .filter((p) => !(savedOnly && p.id === target.id && !nextSaved)),
    );

    try {
      const { response, result } = await apiFetch<{ saved: boolean }>(
        `/api/community/posts/${target.id}/save`,
        { method: "POST" },
      );

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.error?.message ?? "Unable to update save.");
      }
      showToast({
        title: result.data.saved ? "Saved to bookmarks" : "Removed from saved",
      });
    } catch (err) {
      setPosts((prev) => {
        const exists = prev.some((p) => p.id === target.id);
        return exists
          ? prev.map((p) => (p.id === target.id ? prevSnapshot : p))
          : [prevSnapshot, ...prev];
      });
      showToast({
        title: err instanceof Error ? err.message : "Could not save listing.",
        tone: "danger",
      });
    }
  };

  const handleShare = async (post: CommunityPostItem) => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/community/posts/${post.id}`
        : `/community/posts/${post.id}`;

    const shareData = {
      title: `${post.title} (${post.estimatedWeightKg} kg)`,
      text: `${WASTE_CATEGORY_META[post.category].shortLabel} in ${post.area} on EcoBid`,
      url: shareUrl,
    };

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast({ title: "Link copied", description: "Share link ready to paste." });
      }
    } catch {
      showToast({ title: "Share link", description: shareUrl });
    }
  };

  const handleOpenBid = (post: CommunityPostItem) => {
    const refRate = rateByCategory.get(post.category);
    setBidPost(post);
    setPricePerKg(
      post.myBid
        ? String(post.myBid.pricePerKg)
        : String(
            refRate?.minPriceBdt ?? WASTE_CATEGORY_META[post.category].defaultMin,
          ),
    );
    setPickupEta(post.myBid?.pickupEta ?? "Within 2 hours");
    setBidNote(post.myBid?.note ?? "");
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
      await loadFeed();
      if (onBidSuccess) await onBidSuccess();
    } catch {
      setBidError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setBidBusy(false);
    }
  };

  const handleCancelOwnerPost = async (post: CommunityPostItem) => {
    setCancelBusyId(post.id);
    try {
      const { response, result } = await apiFetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      if (!response.ok || !result.success) {
        showToast({
          title: result.error?.message ?? "Unable to cancel post.",
          tone: "danger",
        });
        return;
      }
      void triggerHaptic("medium");
      showToast({ title: "Post cancelled", tone: "ochre" });
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (onPostCancelled) await onPostCancelled();
    } finally {
      setCancelBusyId(null);
    }
  };

  const parsedBidPrice = Number(pricePerKg);
  const estimatedBidTotal =
    bidPost && Number.isFinite(parsedBidPrice) && parsedBidPrice > 0
      ? Math.round(parsedBidPrice * bidPost.estimatedWeightKg)
      : 0;

  const isVerifiedRecycler =
    user?.role === "RECYCLER" &&
    user.recyclerProfile?.verificationStatus === "VERIFIED";

  return (
    <div
      className="space-y-4"
      onTouchStart={(e) => {
        if (window.scrollY <= 4) {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }
      }}
      onTouchMove={(e) => {
        if (touchStartYRef.current === null) return;
        const delta = (e.touches[0]?.clientY ?? 0) - touchStartYRef.current;
        if (delta > 0 && window.scrollY <= 4) {
          setPullDistance(Math.min(72, Math.round(delta * 0.45)));
        }
      }}
      onTouchEnd={() => {
        if (pullDistance >= 52 && !pullRefreshing) {
          void triggerHaptic("light");
          void loadFeed({ isRefresh: true });
        }
        touchStartYRef.current = null;
        setPullDistance(0);
      }}
    >
      {/* Pull-to-refresh indicator */}
      {pullDistance > 8 || pullRefreshing ? (
        <div className="flex items-center justify-center gap-2 py-1 text-xs font-semibold text-ledger-accentInk">
          <RefreshCw
            size={14}
            className={pullRefreshing ? "animate-spin" : ""}
          />
          <span>{pullRefreshing ? "Refreshing feed..." : "Release to refresh"}</span>
        </div>
      ) : null}

      <FeedFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        category={category}
        onCategoryChange={setCategory}
        sort={sort}
        onSortChange={setSort}
        myAreaOnly={myAreaOnly}
        onToggleMyArea={() => setMyAreaOnly((v) => !v)}
        onlyOpen={onlyOpen}
        onToggleOnlyOpen={() => setOnlyOpen((v) => !v)}
        savedOnly={savedOnly}
        onToggleSaved={() => setSavedOnly((v) => !v)}
        userArea={user?.area}
      />

      {/* "N new posts" floating pill */}
      {newPostsAvailable > 0 ? (
        <div className="sticky top-[66px] z-20 flex justify-center">
          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              window.scrollTo({ top: 0, behavior: "smooth" });
              void loadFeed({ isRefresh: true });
            }}
            className="eco-pop inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-ledger-glassBorder bg-ledger-forest px-4 text-xs font-bold text-ledger-forestInk shadow-elevated transition active:scale-95"
          >
            <ArrowUp size={13} />
            {newPostsAvailable}{" "}
            {newPostsAvailable === 1 ? "new post" : "new posts"}
          </button>
        </div>
      ) : null}

      {loading ? (
        <FeedSkeleton />
      ) : posts.length === 0 ? (
        <EmptyState
          title={savedOnly ? "No saved listings" : "No community posts match"}
          description={
            savedOnly
              ? "Tap Save on any listing in the feed to bookmark it here."
              : "Try clearing a filter or check back shortly for new scrap listings."
          }
        />
      ) : (
        <div className="space-y-3.5">
          {posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              viewerRole={user?.role ?? "HOUSEHOLD"}
              isVerifiedRecycler={isVerifiedRecycler}
              isSuspended={Boolean(user?.isSuspended)}
              marketRate={rateByCategory.get(post.category)}
              onToggleLike={(p) => void handleToggleLike(p)}
              onToggleSave={(p) => void handleToggleSave(p)}
              onOpenComments={(p) => setCommentPost(p)}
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
              onCancelPost={(p) => void handleCancelOwnerPost(p)}
              cancelBusy={cancelBusyId === post.id}
            />
          ))}

          {nextCursor ? (
            <div ref={sentinelRef} className="pt-2">
              <Button
                variant="secondary"
                className="w-full"
                disabled={loadingMore}
                onClick={() => void loadMore()}
              >
                {loadingMore ? (
                  <>
                    <LoaderCircle size={15} className="animate-spin" /> Loading
                    more...
                  </>
                ) : (
                  "Load more posts"
                )}
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <ImageLightbox
        images={lightboxData?.images ?? []}
        initialIndex={lightboxData ? lightboxData.index : null}
        altPrefix={lightboxData?.title ?? "Waste material"}
        onClose={() => setLightboxData(null)}
      />

      <CommentSheet
        open={Boolean(commentPost)}
        post={commentPost}
        viewerId={user?.id ?? ""}
        isSuspended={Boolean(user?.isSuspended)}
        commentBannedUntil={user?.commentBannedUntil ?? null}
        onClose={() => setCommentPost(null)}
        onCommentCountChange={(postId, nextCount) => {
          setPosts((prev) =>
            prev.map((p) =>
              p.id === postId ? { ...p, commentCount: nextCount } : p,
            ),
          );
          setCommentPost((curr) =>
            curr && curr.id === postId ? { ...curr, commentCount: nextCount } : curr,
          );
        }}
        onReportComment={(comment: CommunityCommentItem) =>
          setReportTarget({
            targetType: "COMMENT",
            targetId: comment.id,
            label: comment.body.slice(0, 60),
          })
        }
      />

      <ReportSheet
        open={Boolean(reportTarget)}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />

      {/* Recycler Place / Update Bid BottomSheet */}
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
                {rateByCategory.get(bidPost.category)?.minPriceBdt ??
                  WASTE_CATEGORY_META[bidPost.category].defaultMin}
                –
                {rateByCategory.get(bidPost.category)?.maxPriceBdt ??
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
                  <LoaderCircle size={16} className="animate-spin" /> Submitting...
                </>
              ) : (
                "Submit BDT/kg Offer"
              )}
            </Button>
          </form>
        ) : null}
      </BottomSheet>
    </div>
  );
}
