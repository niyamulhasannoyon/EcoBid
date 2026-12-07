"use client";

import {
  Bookmark,
  ChevronRight,
  Heart,
  MessageCircle,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/community/Avatar";
import { SoldBadge } from "@/components/community/SoldBadge";
import { useLanguage } from "@/components/i18n/language-provider";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { buildCommunityCardView } from "@/lib/community-card-view";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { splitTextForHighlight } from "@/lib/search";
import type { UserRole } from "@/types/auth";
import type { CommunityPostItem } from "@/types/community";
import type { MarketRateItem } from "@/types/marketplace";

interface FeedPostCardProps {
  post: CommunityPostItem;
  searchQuery?: string;
  viewerRole: UserRole;
  isVerifiedCollector: boolean;
  isSuspended?: boolean;
  marketRate?: MarketRateItem;
  onToggleLike: (post: CommunityPostItem) => void;
  onToggleSave: (post: CommunityPostItem) => void;
  onOpenComments: (post: CommunityPostItem) => void;
  onOpenLikes?: (post: CommunityPostItem) => void;
  onShare: (post: CommunityPostItem) => void;
  onReportPost: (post: CommunityPostItem) => void;
  onInspectPhotos: (images: string[], index: number, title: string) => void;
  onClaimPickup?: (post: CommunityPostItem) => void;
  claimBusy?: boolean;
  onOpenChat?: (post: CommunityPostItem) => void;
  onCancelPost?: (post: CommunityPostItem) => void;
  cancelBusy?: boolean;
}

function HighlightedText({
  text,
  query,
}: {
  text: string;
  query?: string;
}) {
  if (!query || !query.trim()) {
    return <>{text}</>;
  }
  const segments = splitTextForHighlight(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <mark
            key={idx}
            className="rounded bg-ledger-forest/18 px-0.5 font-semibold text-ledger-ink"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </>
  );
}

export function FeedPostCard({
  post,
  searchQuery,
  viewerRole,
  isVerifiedCollector,
  isSuspended = false,
  onToggleLike,
  onToggleSave,
  onOpenComments,
  onOpenLikes,
  onInspectPhotos,
  onClaimPickup,
  claimBusy = false,
}: FeedPostCardProps) {
  const { lang, t } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);
  const [heartPopKey, setHeartPopKey] = useState(0);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressedRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => clearLongPress, []);

  const meta = WASTE_CATEGORY_META[post.category];
  const locMeta = getCategoryMeta(post.category, lang);
  const isSold = post.status !== "OPEN";

  const viewModel = useMemo(
    () =>
      buildCommunityCardView({
        title: post.title,
        description: post.description,
        categoryLabel: locMeta.short,
        estimatedWeightKg: post.estimatedWeightKg,
        weightUnitLabel: t.common.kg,
        photos: post.photos,
        area: post.area,
        createdAt: post.createdAt,
        ratingAvg: post.seller.ratingAvg,
        ratingCount: post.seller.ratingCount,
        locale: lang,
      }),
    [
      post.title,
      post.description,
      locMeta.short,
      post.estimatedWeightKg,
      t.common.kg,
      post.photos,
      post.area,
      post.createdAt,
      post.seller.ratingAvg,
      post.seller.ratingCount,
      lang,
    ],
  );

  useEffect(() => {
    setImgFailed(false);
  }, [viewModel.primaryPhoto]);

  const handleLikePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!onOpenLikes) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearLongPress();
    longPressedRef.current = false;
    longPressTimerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      longPressTimerRef.current = null;
      void triggerHaptic("medium");
      onOpenLikes(post);
    }, 600);
  };

  const showClaimButton =
    viewerRole === "COLLECTOR" &&
    post.status === "OPEN" &&
    isVerifiedCollector &&
    Boolean(onClaimPickup) &&
    !isSuspended;

  return (
    <article className="eco-feed-card eco-fade-in overflow-hidden rounded-2xl border border-ledger-border bg-ledger-surface px-3 py-1.5 shadow-ledger">
      {/* 1. Single-line compact header (28px avatar, name, star rating, Area · time, right-aligned status pill) */}
      <header className="flex h-7 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Avatar
            initials={post.seller.initials}
            color={post.seller.avatarColor}
            src={post.seller.avatarUrl}
            size="sm"
            label={post.seller.displayName}
          />
          <span className="min-w-0 truncate text-[13px] font-bold text-ledger-ink">
            <HighlightedText text={post.seller.displayName} query={searchQuery} />
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-semibold tabular-nums text-ledger-ink">
            <Star
              size={10}
              className="fill-amber-400 text-amber-500"
              aria-hidden="true"
            />
            {viewModel.ratingLabel}
          </span>
          <span className="text-[11px] text-ledger-muted" aria-hidden="true">
            ·
          </span>
          <span className="min-w-0 truncate text-[11px] text-ledger-muted">
            <HighlightedText text={viewModel.areaTimeLabel} query={searchQuery} />
          </span>
        </div>

        <div className="shrink-0">
          {isSold ? (
            <SoldBadge status={post.status} />
          ) : (
            <StatusBadge status="OPEN" />
          )}
        </div>
      </header>

      {/* 2. Horizontal split body */}
      <div className="mt-1 flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[14px] font-extrabold leading-[18px] tracking-tight text-ledger-ink">
            <HighlightedText text={viewModel.title} query={searchQuery} />
          </h2>

          {viewModel.showDescription && viewModel.description ? (
            <p className="mt-0.5 truncate text-[12px] leading-[16px] text-ledger-secondary">
              <HighlightedText text={viewModel.description} query={searchQuery} />
            </p>
          ) : null}

          <div className="mt-1 flex items-center">
            <span
              className="inline-flex h-[22px] max-w-full items-center gap-1 truncate rounded-full border border-ledger-border/80 px-2 text-[11px] font-semibold text-ledger-ink"
              style={{ backgroundColor: `${meta.swatchColor}14` }}
            >
              <WasteCategoryGlyph category={post.category} size={11} />
              <span className="truncate">{viewModel.metaLabel}</span>
            </span>
          </div>
        </div>

        {viewModel.hasPhoto && viewModel.primaryPhoto ? (
          <button
            type="button"
            aria-label={`View photo 1 for ${viewModel.title}`}
            onClick={() => onInspectPhotos(post.photos, 0, post.title)}
            className="group relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-xl border border-ledger-border/70 bg-ledger-recessed transition active:scale-[0.98]"
          >
            {!imgFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={viewModel.primaryPhoto}
                alt={viewModel.title}
                loading="lazy"
                decoding="async"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center"
                style={{ backgroundColor: `${meta.swatchColor}18` }}
              >
                <WasteCategoryGlyph category={post.category} size={28} />
              </div>
            )}

            {viewModel.extraPhotoBadge ? (
              <span className="pointer-events-none absolute bottom-1 right-1 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                {viewModel.extraPhotoBadge}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>

      {/* 3. Slim 34px footer bar (Like, Comment, Save, and Details/Action link) */}
      <footer className="mt-1 flex h-[34px] items-center justify-between border-t border-ledger-border/70 pt-1">
        <div className="flex items-center gap-1">
          <div className="flex items-center">
            <button
              type="button"
              disabled={isSuspended}
              onPointerDown={handleLikePointerDown}
              onPointerUp={clearLongPress}
              onPointerCancel={clearLongPress}
              onPointerLeave={clearLongPress}
              onContextMenu={(e) => {
                if (onOpenLikes) e.preventDefault();
              }}
              onClick={() => {
                if (longPressedRef.current) {
                  longPressedRef.current = false;
                  return;
                }
                void triggerHaptic(post.viewerHasLiked ? "light" : "success");
                setHeartPopKey((k) => k + 1);
                onToggleLike(post);
              }}
              aria-pressed={post.viewerHasLiked}
              aria-label={post.viewerHasLiked ? "Unlike post" : "Like post"}
              className={`inline-flex h-[28px] select-none items-center gap-1 rounded-lg px-2 text-xs font-semibold transition hover:bg-ledger-recessed active:scale-95 disabled:opacity-50 ${
                post.viewerHasLiked
                  ? "text-ledger-crimson"
                  : "text-ledger-secondary hover:text-ledger-ink"
              }`}
            >
              <Heart
                key={heartPopKey}
                size={14}
                className={`${
                  post.viewerHasLiked ? "fill-ledger-crimson" : ""
                } ${heartPopKey > 0 ? "eco-heart-pop" : ""}`}
                aria-hidden="true"
              />
              {post.likeCount > 0 ? (
                <span className="font-mono text-[11px] tabular-nums">
                  {post.likeCount}
                </span>
              ) : null}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              onOpenComments(post);
            }}
            aria-label={`Comments (${post.commentCount})`}
            className="inline-flex h-[28px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
          >
            <MessageCircle size={14} aria-hidden="true" />
            <span className="font-mono text-[11px] tabular-nums">
              {post.commentCount}
            </span>
          </button>

          <button
            type="button"
            disabled={isSuspended}
            onClick={() => {
              void triggerHaptic("light");
              onToggleSave(post);
            }}
            aria-pressed={post.viewerHasSaved}
            aria-label={post.viewerHasSaved ? "Unsave listing" : "Save listing"}
            className={`inline-flex h-[28px] items-center justify-center rounded-lg px-2 transition hover:bg-ledger-recessed active:scale-95 disabled:opacity-50 ${
              post.viewerHasSaved
                ? "text-ledger-accentInk"
                : "text-ledger-secondary hover:text-ledger-ink"
            }`}
          >
            <Bookmark
              size={14}
              className={post.viewerHasSaved ? "fill-current" : ""}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {showClaimButton ? (
            <button
              type="button"
              disabled={claimBusy}
              onClick={() => {
                void triggerHaptic("medium");
                onClaimPickup?.(post);
              }}
              className="inline-flex h-[26px] items-center rounded-lg bg-ledger-forest px-2.5 text-[11px] font-bold text-ledger-forestInk transition active:scale-95 disabled:opacity-50"
            >
              {claimBusy ? "..." : lang === "bn" ? "গ্রহণ" : "Accept"}
            </button>
          ) : null}

          <Link
            href={`/community/posts/${post.id}`}
            onClick={() => void triggerHaptic("light")}
            className="inline-flex h-[26px] items-center gap-0.5 rounded-lg px-2 text-[11px] font-bold text-ledger-accentInk transition hover:bg-ledger-recessed active:scale-95"
          >
            <span>{lang === "bn" ? "বিস্তারিত" : "Details"}</span>
            <ChevronRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </footer>
    </article>
  );
}
