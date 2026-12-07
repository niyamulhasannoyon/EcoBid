"use client";

import { ArrowUp, LoaderCircle, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import { CommentSheet } from "@/components/community/CommentSheet";
import { FeedFilters } from "@/components/community/FeedFilters";
import { FeedPostCard } from "@/components/community/FeedPostCard";
import { FeedSkeleton } from "@/components/community/FeedSkeleton";
import { LikesSheet } from "@/components/community/LikesSheet";
import { ReportSheet } from "@/components/community/ReportSheet";
import { MarketRatesSheet } from "@/components/dashboard/market-rates-strip";
import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { formatNumber, getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { getFeedSnapshotCache } from "@/lib/snapshot-storage";
import { useForegroundPolling } from "@/lib/use-polling";
import {
  broadcastRealtimeEvent,
  isSignalOnlyEvent,
  useRealtimeEvents,
} from "@/lib/use-realtime";
import type {
  CommunityCommentItem,
  CommunityPostItem,
  FeedSort,
  FeedStatusFilter,
  ReportTargetType,
} from "@/types/community";
import type { MarketRateItem, WasteCategory } from "@/types/marketplace";

interface CommunityFeedProps {
  rates: MarketRateItem[];
  onClaimSuccess?: () => Promise<void> | void;
  onPostCancelled?: () => Promise<void> | void;
  refreshSignal?: number;
}

export function CommunityFeed({
  rates,
  onClaimSuccess,
  onPostCancelled,
  refreshSignal = 0,
}: CommunityFeedProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const defaultStatus: FeedStatusFilter = user?.role === "COLLECTOR" ? "OPEN" : "ALL";

  const [posts, setPosts] = useState<CommunityPostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [ratesSheetOpen, setRatesSheetOpen] = useState(false);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [newPostsAvailable, setNewPostsAvailable] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState<WasteCategory | "ALL">("ALL");
  const [sort, setSort] = useState<FeedSort>("newest");
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FeedStatusFilter>(defaultStatus);
  const [savedOnly, setSavedOnly] = useState(false);
  const collectorDefaultAppliedRef = useRef(user?.role === "COLLECTOR");
  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const postsRef = useRef<CommunityPostItem[]>([]);
  postsRef.current = posts;

  const isDefaultSnapshotView =
    sort === "newest" &&
    category === "ALL" &&
    !debouncedQuery &&
    !selectedArea &&
    !savedOnly;

  useEffect(() => {
    if (!collectorDefaultAppliedRef.current && user?.role === "COLLECTOR") {
      collectorDefaultAppliedRef.current = true;
      setStatusFilter("OPEN");
    }
  }, [user?.role]);

  // Modals / Sheets
  const [lightboxData, setLightboxData] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);
  const [commentPost, setCommentPost] = useState<CommunityPostItem | null>(null);
  const [likesPost, setLikesPost] = useState<CommunityPostItem | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    label: string;
  } | null>(null);

  // Claim & Chat (for Verified Collectors)
  const [claimingPostId, setClaimingPostId] = useState<string | null>(null);
  const [chatPostId, setChatPostId] = useState<string | null>(null);
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);

  // Infinite scroll & pull-to-refresh refs
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const id = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
      setSort((prev) => {
        if (trimmed && prev === "newest") return "relevance";
        if (!trimmed && prev === "relevance") return "newest";
        return prev;
      });
    }, 280);
    return () => window.clearTimeout(id);
  }, [searchQuery]);

  const handleSearchSubmit = useCallback((value: string) => {
    const trimmed = value.trim();
    setDebouncedQuery(trimmed);
    setSort((prev) => {
      if (trimmed && prev === "newest") return "relevance";
      if (!trimmed && prev === "relevance") return "newest";
      return prev;
    });
  }, []);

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
      params.set("status", statusFilter);
      if (category !== "ALL") params.set("category", category);
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (selectedArea) params.set("area", selectedArea);
      if (savedOnly) params.set("saved", "true");
      if (cursor) params.set("cursor", cursor);
      return params.toString();
    },
    [sort, statusFilter, category, debouncedQuery, selectedArea, savedOnly],
  );

  const loadFeed = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqId = ++requestSeqRef.current;

      if (opts?.isRefresh) setPullRefreshing(true);
      setFetchError(null);
      try {
        const { response, result } = await apiFetch<{
          posts: CommunityPostItem[];
          nextCursor: string | null;
          totalCount?: number;
        }>(`/api/community/posts?${buildFeedParams()}`, {
          signal: controller.signal,
        });

        if (reqId !== requestSeqRef.current) return;
        if (response.ok && result.success && result.data) {
          setPosts(result.data.posts);
          setNextCursor(result.data.nextCursor);
          const resolvedTotal =
            typeof result.data.totalCount === "number"
              ? result.data.totalCount
              : result.data.posts.length;
          setTotalCount(resolvedTotal);
          setNewPostsAvailable(0);
          setFetchError(null);

          if (user?.id && isDefaultSnapshotView) {
            void getFeedSnapshotCache().write({
              key: `community:${statusFilter}`,
              userId: user.id,
              data: {
                posts: result.data.posts.slice(0, 15).map((post) => ({
                  ...post,
                  recentComments: [],
                })),
                nextCursor: result.data.nextCursor,
                totalCount: resolvedTotal,
              },
            });
          }
        } else {
          setFetchError(result.error?.message ?? "FETCH_FAILED");
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (reqId === requestSeqRef.current) {
          setFetchError("NETWORK_ERROR");
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoading(false);
          setPullRefreshing(false);
        }
      }
    },
    [buildFeedParams, isDefaultSnapshotView, statusFilter, user?.id],
  );

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const shouldTrySnapshot = Boolean(user?.id) && isDefaultSnapshotView;

    if (!shouldTrySnapshot) {
      setLoading(true);
      void loadFeed();
      return;
    }

    if (postsRef.current.length === 0) {
      setLoading(true);
    }

    void getFeedSnapshotCache()
      .read<{
        posts: CommunityPostItem[];
        nextCursor: string | null;
        totalCount: number;
      }>({
        key: `community:${statusFilter}`,
        userId: user!.id,
      })
      .then((cached) => {
        if (cancelled) return;
        if (cached.status === "HIT" && cached.data.posts.length > 0) {
          setPosts(cached.data.posts);
          setNextCursor(cached.data.nextCursor);
          setTotalCount(cached.data.totalCount);
          setLoading(false);
        }
      })
      .catch(() => {});

    void loadFeed();

    return () => {
      cancelled = true;
    };
  }, [isDefaultSnapshotView, loadFeed, refreshSignal, statusFilter, user]);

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

  // Silent in-place sync for likes, comments, bids, status, and new posts
  const syncFeedSnapshot = useCallback(async () => {
    if (loading) return;
    const fetchLimit = Math.min(36, Math.max(12, posts.length || 12));
    const { response, result } = await apiFetch<{
      posts: CommunityPostItem[];
    }>(`/api/community/posts?${buildFeedParams(undefined, fetchLimit)}`);

    if (!response.ok || !result.success || !result.data) return;
    const incoming = result.data.posts;
    const incomingMap = new Map(incoming.map((p) => [p.id, p]));
    const existingIds = new Set(posts.map((p) => p.id));
    const unseen = incoming.filter((p) => !existingIds.has(p.id));

    setPosts((prev) => {
      const updated = prev.map((existing) => incomingMap.get(existing.id) ?? existing);
      if (unseen.length > 0 && sort === "newest" && typeof window !== "undefined" && window.scrollY < 160) {
        return [...unseen, ...updated];
      }
      return updated;
    });

    setCommentPost((curr) => (curr ? (incomingMap.get(curr.id) ?? curr) : null));

    if (unseen.length > 0 && sort === "newest" && (typeof window === "undefined" || window.scrollY >= 160)) {
      setNewPostsAvailable(unseen.length);
    }
  }, [loading, posts, sort, buildFeedParams]);

  const sseConnected = useRealtimeEvents((event) => {
    if (isSignalOnlyEvent(event)) {
      if (event.type === "community:post_deleted") {
        const { postId } = event.payload;
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      } else {
        void syncFeedSnapshot();
      }
      return;
    }
    switch (event.type) {
      case "community:post_liked": {
        const { postId, likeCount, actorId, liked } = event.payload;
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  likeCount,
                  viewerHasLiked:
                    actorId === user?.id ? liked : p.viewerHasLiked,
                }
              : p,
          ),
        );
        setCommentPost((curr) =>
          curr && curr.id === postId
            ? {
                ...curr,
                likeCount,
                viewerHasLiked:
                  actorId === user?.id ? liked : curr.viewerHasLiked,
              }
            : curr,
        );
        break;
      }
      case "community:post_commented":
      case "community:comment_deleted": {
        const { postId, commentCount } = event.payload;
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, commentCount } : p,
          ),
        );
        setCommentPost((curr) =>
          curr && curr.id === postId ? { ...curr, commentCount } : curr,
        );
        break;
      }
      case "community:post_deleted": {
        const { postId } = event.payload;
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        break;
      }
      case "community:post_created":
      case "community:post_updated":
      case "marketplace:pickup_claimed":
      case "marketplace:hub_verified":
      case "marketplace:pickup_updated":
      case "marketplace:pickup_message":
      case "marketplace:pickup_messages_read": {
        void syncFeedSnapshot();
        break;
      }
      default:
        break;
    }
  }, true);

  useForegroundPolling(syncFeedSnapshot, sseConnected ? 20_000 : 4_000, true);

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
      if (user?.id) {
        broadcastRealtimeEvent({
          type: "community:post_liked",
          payload: {
            postId: target.id,
            likeCount: result.data.likeCount,
            actorId: user.id,
            liked: result.data.liked,
          },
        });
      }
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
      text: `${WASTE_CATEGORY_META[post.category].shortLabel} in ${post.area} on ReValue`,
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

  const handleClaimPickup = async (post: CommunityPostItem) => {
    setClaimingPostId(post.id);
    try {
      const { response, result } = await apiFetch(`/api/posts/${post.id}/claim`, {
        method: "POST",
      });
      if (!response.ok || !result.success) {
        showToast({
          title: result.error?.message ?? "Unable to accept pickup.",
          tone: "danger",
        });
        return;
      }
      void triggerHaptic("medium");
      showToast({
        title: t.collector.pickupClaimedSuccess,
        tone: "success",
      });
      await loadFeed();
      if (onClaimSuccess) await onClaimSuccess();
    } finally {
      setClaimingPostId(null);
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

  const isVerifiedCollector =
    user?.role === "COLLECTOR" &&
    user.collectorProfile?.verificationStatus === "VERIFIED";

  return (
    <div
      className="space-y-2.5"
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

      <div className="sticky top-[52px] z-20 -mx-4 bg-ledger-bg/95 px-4 pb-1.5 pt-0.5 backdrop-blur-sm">
        <FeedFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={handleSearchSubmit}
          isSearching={
            searchQuery.trim() !== debouncedQuery ||
            (loading && debouncedQuery.length > 0)
          }
          category={category}
          onCategoryChange={setCategory}
          sort={sort}
          onSortChange={setSort}
          selectedArea={selectedArea}
          onAreaChange={setSelectedArea}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          savedOnly={savedOnly}
          onToggleSaved={() => setSavedOnly((v) => !v)}
          userArea={user?.area}
          defaultStatus={defaultStatus}
          onOpenRates={rates.length > 0 ? () => setRatesSheetOpen(true) : undefined}
        />
      </div>

      {/* Active Search / Filter Summary Bar */}
      {debouncedQuery ||
      category !== "ALL" ||
      selectedArea ||
      savedOnly ||
      statusFilter !== defaultStatus ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ledger-border/80 bg-ledger-recessed/65 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {totalCount !== null && !loading ? (
              <span className="font-bold text-ledger-ink">
                {debouncedQuery
                  ? lang === "bn"
                    ? `“${debouncedQuery}”-এর জন্য ${formatNumber(totalCount, lang)}টি ফলাফল`
                    : `${formatNumber(totalCount, lang)} ${totalCount === 1 ? "result" : "results"} for “${debouncedQuery}”`
                  : lang === "bn"
                    ? `${formatNumber(totalCount, lang)}টি পোস্ট পাওয়া গেছে`
                    : `${formatNumber(totalCount, lang)} matching ${totalCount === 1 ? "listing" : "listings"}`}
              </span>
            ) : (
              <span className="font-semibold text-ledger-secondary">
                {lang === "bn" ? "খোঁজা হচ্ছে..." : "Searching..."}
              </span>
            )}

            {category !== "ALL" ? (
              <button
                type="button"
                onClick={() => setCategory("ALL")}
                className="inline-flex items-center gap-1 rounded-full border border-ledger-border bg-ledger-surface px-2 py-0.5 text-[11px] font-semibold text-ledger-ink hover:border-ledger-forest/40"
              >
                {getCategoryMeta(category, lang).short}
                <X size={10} />
              </button>
            ) : null}

            {selectedArea ? (
              <button
                type="button"
                onClick={() => setSelectedArea(null)}
                className="inline-flex items-center gap-1 rounded-full border border-ledger-border bg-ledger-surface px-2 py-0.5 text-[11px] font-semibold text-ledger-ink hover:border-ledger-forest/40"
              >
                {selectedArea}
                <X size={10} />
              </button>
            ) : null}

            {statusFilter !== defaultStatus ? (
              <button
                type="button"
                onClick={() => setStatusFilter(defaultStatus)}
                className="inline-flex items-center gap-1 rounded-full border border-ledger-border bg-ledger-surface px-2 py-0.5 text-[11px] font-semibold text-ledger-ink hover:border-ledger-forest/40"
              >
                {statusFilter === "ALL"
                  ? t.community.filterAll
                  : statusFilter === "OPEN"
                    ? t.community.filterOpen
                    : t.community.filterSold}
                <X size={10} />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              setSearchQuery("");
              setDebouncedQuery("");
              setCategory("ALL");
              setSelectedArea(null);
              setStatusFilter(defaultStatus);
              setSavedOnly(false);
              setSort("newest");
            }}
            className="shrink-0 text-[11px] font-bold text-ledger-accentInk hover:underline"
          >
            {lang === "bn" ? "সব মুছুন" : "Clear all"}
          </button>
        </div>
      ) : null}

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
      ) : fetchError ? (
        <div className="rounded-2xl border border-ledger-border bg-ledger-surface px-4 py-5 text-center shadow-ledger">
          <p className="text-sm font-bold text-ledger-ink">
            {lang === "bn" ? "ফিড লোড হয়নি" : "Unable to load feed"}
          </p>
          <p className="mt-1 text-xs text-ledger-secondary">
            {fetchError === "NETWORK_ERROR"
              ? lang === "bn"
                ? "নেটওয়ার্ক ত্রুটি। আবার চেষ্টা করুন।"
                : "Network error. Please try again."
              : fetchError === "FETCH_FAILED"
                ? lang === "bn"
                  ? "ফিড লোড করা যায়নি।"
                  : "Could not load community feed."
                : fetchError}
          </p>
          <div className="mt-3 flex justify-center">
            <Button
              size="small"
              onClick={() => {
                void triggerHaptic("light");
                setLoading(true);
                void loadFeed();
              }}
            >
              <RefreshCw size={13} aria-hidden="true" />
              {lang === "bn" ? "আবার চেষ্টা করুন" : "Retry"}
            </Button>
          </div>
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          title={
            savedOnly
              ? lang === "bn"
                ? "কোনো সেভ করা পোস্ট নেই"
                : "No saved listings"
              : debouncedQuery
                ? lang === "bn"
                  ? `“${debouncedQuery}”-এর কোনো পোস্ট পাওয়া যায়নি`
                  : `No matches for “${debouncedQuery}”`
                : lang === "bn"
                  ? "কোনো পোস্ট পাওয়া যায়নি"
                  : "No listings found"
          }
          description={
            savedOnly
              ? lang === "bn"
                ? "যেকোনো পোস্টে সেভ বাটনে ট্যাপ করুন।"
                : "Tap Save on any listing."
              : debouncedQuery
                ? lang === "bn"
                  ? "বানান ঠিক আছে কিনা দেখুন অথবা ফিল্টার বদলে আবার খুঁজুন।"
                  : "Try fewer words, another material/area, or broaden your filters."
                : lang === "bn"
                  ? "অন্য ক্যাটাগরি বা ফিল্টার দিয়ে দেখুন।"
                  : "Try another filter or category."
          }
          action={
            debouncedQuery ||
            category !== "ALL" ||
            selectedArea ||
            savedOnly ||
            statusFilter === "OPEN" ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {statusFilter === "OPEN" ? (
                  <Button
                    variant="secondary"
                    onClick={() => setStatusFilter("ALL")}
                  >
                    {lang === "bn"
                      ? "বিক্রিত পোস্টসহ খুঁজুন"
                      : "Include sold listings"}
                  </Button>
                ) : null}
                {debouncedQuery ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery("");
                      setDebouncedQuery("");
                      if (sort === "relevance") setSort("newest");
                    }}
                  >
                    {lang === "bn" ? "খোঁজা মুছুন" : "Clear search"}
                  </Button>
                ) : null}
                {category !== "ALL" || selectedArea || savedOnly ? (
                  <Button
                    onClick={() => {
                      setCategory("ALL");
                      setSelectedArea(null);
                      setSavedOnly(false);
                    }}
                  >
                    {lang === "bn" ? "সব ফিল্টার রিসেট" : "Reset filters"}
                  </Button>
                ) : null}
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              searchQuery={debouncedQuery}
              viewerRole={user?.role ?? "HOUSEHOLD"}
              isVerifiedCollector={isVerifiedCollector}
              isSuspended={Boolean(user?.isSuspended)}
              marketRate={rateByCategory.get(post.category)}
              onToggleLike={(p) => void handleToggleLike(p)}
              onToggleSave={(p) => void handleToggleSave(p)}
              onOpenComments={(p) => setCommentPost(p)}
              onOpenLikes={(p) => setLikesPost(p)}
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
              onClaimPickup={(p) => void handleClaimPickup(p)}
              claimBusy={claimingPostId === post.id}
              onOpenChat={(p) => setChatPostId(p.id)}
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
        onOpenLikes={(p) => setLikesPost(p)}
      />

      <LikesSheet
        open={Boolean(likesPost)}
        post={likesPost}
        viewerId={user?.id ?? ""}
        onClose={() => setLikesPost(null)}
      />

      <ReportSheet
        open={Boolean(reportTarget)}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />

      <BidChatSheet
        open={Boolean(chatPostId)}
        postId={chatPostId}
        onClose={() => setChatPostId(null)}
        onMessagesRead={() => void syncFeedSnapshot()}
      />

      <MarketRatesSheet
        open={ratesSheetOpen}
        onClose={() => setRatesSheetOpen(false)}
        rates={rates}
      />
    </div>
  );
}
