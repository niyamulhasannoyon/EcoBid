"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { CommentSheet } from "@/components/community/CommentSheet";
import { FeedPostCard } from "@/components/community/FeedPostCard";
import { FeedPostCardSkeleton } from "@/components/community/FeedSkeleton";
import { NotificationBell } from "@/components/community/NotificationBell";
import { ReportSheet } from "@/components/community/ReportSheet";
import { BrandMark } from "@/components/site/brand";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Field, TextareaField } from "@/components/ui/field";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getDashboardPathForRole } from "@/lib/geo";
import { triggerHaptic } from "@/lib/native";
import type {
  CommunityCommentItem,
  CommunityPostItem,
  ReportTargetType,
} from "@/types/community";
import type { MarketRateItem } from "@/types/marketplace";

export function CommunityPostDetailView({ postId }: { postId: string }) {
  const { user, loading: authLoading } = useAuth();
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
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    label: string;
  } | null>(null);

  const [bidOpen, setBidOpen] = useState(false);
  const [pricePerKg, setPricePerKg] = useState("");
  const [pickupEta, setPickupEta] = useState("Within 2 hours");
  const [bidNote, setBidNote] = useState("");
  const [bidBusy, setBidBusy] = useState(false);
  const [bidError, setBidError] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(
        `/login?next=${encodeURIComponent(`/community/posts/${postId}`)}`,
      );
    }
  }, [authLoading, user, postId, router]);

  const loadPost = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [postRes, ratesRes] = await Promise.all([
        apiFetch<{ post: CommunityPostItem }>(`/api/community/posts/${postId}`),
        apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates"),
      ]);
      if (!postRes.response.ok || !postRes.result.success || !postRes.result.data) {
        setError(postRes.result.error?.message ?? "Post not found.");
        return;
      }
      setPost(postRes.result.data.post);
      setError("");
      if (ratesRes.response.ok && ratesRes.result.success && ratesRes.result.data) {
        setRates(ratesRes.result.data.rates);
      }
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setLoading(false);
    }
  }, [postId, user]);

  useEffect(() => {
    if (user) {
      void loadPost();
    }
  }, [user, loadPost]);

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

  const handleOpenBid = (target: CommunityPostItem) => {
    const refRate = rates.find((r) => r.category === target.category);
    setPricePerKg(
      target.myBid
        ? String(target.myBid.pricePerKg)
        : String(
            refRate?.minPriceBdt ?? WASTE_CATEGORY_META[target.category].defaultMin,
          ),
    );
    setPickupEta(target.myBid?.pickupEta ?? "Within 2 hours");
    setBidNote(target.myBid?.note ?? "");
    setBidError("");
    setBidOpen(true);
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    setBidBusy(true);
    setBidError("");
    try {
      const { response, result } = await apiFetch(`/api/posts/${post.id}/bids`, {
        method: "POST",
        body: JSON.stringify({
          pricePerKg: Number(pricePerKg),
          pickupEta,
          note: bidNote,
        }),
      });
      if (!response.ok || !result.success) {
        setBidError(result.error?.message ?? "Unable to submit bid.");
        return;
      }
      void triggerHaptic("success");
      showToast({ title: "Bid submitted" });
      setBidOpen(false);
      await loadPost();
    } finally {
      setBidBusy(false);
    }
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
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-canvas md:h-[min(860px,calc(100dvh-3rem))] md:min-h-0 md:overflow-y-auto md:rounded-3xl md:border md:border-ledger-border md:shadow-elevated">
        <header className="sticky top-0 z-30 flex h-[58px] items-center justify-between gap-2 border-b border-ledger-border/80 bg-ledger-canvas/90 px-4 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <Link
              href={backHref}
              aria-label="Back to feed"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-ink transition hover:bg-ledger-recessed"
            >
              <ArrowLeft size={17} />
            </Link>
            <BrandMark size={28} />
            <h1 className="text-sm font-extrabold tracking-tight text-ledger-ink">
              Community Post
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            {user ? <NotificationBell /> : null}
            <ThemeToggle className="!h-10 !w-10" />
          </div>
        </header>

        <main className="flex-1 space-y-4 px-4 py-4">
          {authLoading || loading ? (
            <FeedPostCardSkeleton />
          ) : error || !post || !user ? (
            <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-6 text-center shadow-ledger">
              <p className="text-sm font-bold text-ledger-crimson">
                {error || "Post could not be loaded."}
              </p>
              <Link
                href={backHref}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-ledger-forest px-5 text-xs font-bold text-ledger-forestInk"
              >
                Back to Community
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
      />

      <ReportSheet
        open={Boolean(reportTarget)}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />

      <BottomSheet
        open={bidOpen}
        onClose={() => setBidOpen(false)}
        title={post?.title ?? "Place Bid"}
      >
        {post ? (
          <form onSubmit={handleSubmitBid} className="space-y-4">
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
            <Field
              label="Pickup ETA"
              value={pickupEta}
              onChange={(e) => setPickupEta(e.target.value)}
            />
            <TextareaField
              label="Note to seller (optional)"
              value={bidNote}
              onChange={(e) => setBidNote(e.target.value)}
            />
            {bidError ? (
              <p className="text-xs font-medium text-ledger-crimson">{bidError}</p>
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
