"use client";

import {
  BadgeCheck,
  Clock,
  Flag,
  MapPin,
  Scale,
  Star,
} from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/community/Avatar";
import { PostActions } from "@/components/community/PostActions";
import { SoldBadge } from "@/components/community/SoldBadge";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { formatRelativeTime } from "@/lib/community-config";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import type { UserRole } from "@/types/auth";
import type { CommunityPostItem } from "@/types/community";
import type { MarketRateItem } from "@/types/marketplace";

interface FeedPostCardProps {
  post: CommunityPostItem;
  viewerRole: UserRole;
  isVerifiedRecycler: boolean;
  isSuspended?: boolean;
  marketRate?: MarketRateItem;
  onToggleLike: (post: CommunityPostItem) => void;
  onToggleSave: (post: CommunityPostItem) => void;
  onOpenComments: (post: CommunityPostItem) => void;
  onShare: (post: CommunityPostItem) => void;
  onReportPost: (post: CommunityPostItem) => void;
  onInspectPhotos: (images: string[], index: number, title: string) => void;
  onOpenBid?: (post: CommunityPostItem) => void;
  onCancelPost?: (post: CommunityPostItem) => void;
  cancelBusy?: boolean;
}

export function FeedPostCard({
  post,
  viewerRole,
  isVerifiedRecycler,
  isSuspended = false,
  marketRate,
  onToggleLike,
  onToggleSave,
  onOpenComments,
  onShare,
  onReportPost,
  onInspectPhotos,
  onOpenBid,
  onCancelPost,
  cancelBusy = false,
}: FeedPostCardProps) {
  const [expanded, setExpanded] = useState(false);
  const meta = WASTE_CATEGORY_META[post.category];
  const isSold = post.status !== "OPEN";
  const isLongDescription = post.description.length > 130;

  const refMin = marketRate?.minPriceBdt ?? meta.defaultMin;
  const refMax = marketRate?.maxPriceBdt ?? meta.defaultMax;

  return (
    <article className="eco-fade-in rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger">
      {/* Header: Seller Avatar, Name, Rating, Area, Relative Time, Category & Status */}
      <header className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            initials={post.seller.initials}
            color={post.seller.avatarColor}
            size="md"
            label={post.seller.displayName}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-bold text-ledger-ink">
                {post.seller.displayName}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-ledger-recessed px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-ledger-ink">
                <Star
                  size={10}
                  className="fill-amber-400 text-amber-500"
                  aria-hidden="true"
                />
                {post.seller.ratingCount > 0
                  ? `${post.seller.ratingAvg.toFixed(1)} (${post.seller.ratingCount})`
                  : "New"}
              </span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-ledger-muted">
              <span className="inline-flex items-center gap-0.5 truncate text-ledger-secondary">
                <MapPin size={11} className="shrink-0 text-ledger-accentInk" />
                <span className="truncate">{post.area}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(post.createdAt)}</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSold ? (
            <SoldBadge status={post.status} />
          ) : (
            <StatusBadge status="OPEN" />
          )}
          {!post.isOwner && !isSuspended ? (
            <button
              type="button"
              onClick={() => onReportPost(post)}
              aria-label={`Report post ${post.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-ledger-muted transition hover:bg-ledger-recessed hover:text-ledger-ochre"
            >
              <Flag size={13} />
            </button>
          ) : null}
        </div>
      </header>

      {/* Category Chip + Title + Expandable Description */}
      <div className="mt-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-ledger-border/80 px-2.5 py-0.5 text-[11px] font-semibold text-ledger-ink"
            style={{ backgroundColor: `${meta.swatchColor}14` }}
          >
            <WasteCategoryGlyph category={post.category} size={12} />
            {meta.shortLabel}
          </span>
          {typeof post.distanceKm === "number" ? (
            <span className="font-mono text-[11px] font-semibold tabular-nums text-ledger-muted">
              {post.distanceKm} km away
            </span>
          ) : null}
        </div>

        <h2 className="mt-2 text-[15px] font-extrabold leading-snug tracking-tight text-ledger-ink">
          {post.title}
        </h2>

        <p
          className={`mt-1 break-words text-xs leading-relaxed text-ledger-secondary ${
            !expanded && isLongDescription ? "line-clamp-3" : ""
          }`}
        >
          {post.description}
        </p>
        {isLongDescription ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-0.5 text-xs font-bold text-ledger-accentInk hover:underline"
          >
            {expanded ? "See less" : "See more"}
          </button>
        ) : null}
      </div>

      {/* Photos (<= 3, fixed aspect ratio, lazy-loaded, tap -> ImageLightbox) */}
      {post.photos.length > 0 ? (
        <div
          className={`mt-3 grid gap-1.5 overflow-hidden rounded-2xl ${
            post.photos.length === 1
              ? "grid-cols-1"
              : post.photos.length === 2
                ? "grid-cols-2"
                : "grid-cols-3"
          }`}
        >
          {post.photos.slice(0, 3).map((src, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`View photo ${idx + 1} for ${post.title}`}
              onClick={() => onInspectPhotos(post.photos, idx, post.title)}
              className={`group relative overflow-hidden bg-ledger-recessed transition active:scale-[0.99] ${
                post.photos.length === 1
                  ? "aspect-[16/10]"
                  : post.photos.length === 2
                    ? "aspect-[4/3]"
                    : "aspect-square"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`${post.title} photo ${idx + 1}`}
                loading="lazy"
                className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
              />
            </button>
          ))}
        </div>
      ) : null}

      {/* Meta Ledger Strip: Weight, Pickup Window, Reference Rate vs Best Offer */}
      <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-ledger-border/75 bg-ledger-recessed/65 px-3 py-2.5 text-xs">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 font-mono font-bold tabular-nums text-ledger-ink">
            <Scale size={13} className="shrink-0 text-ledger-accentInk" />
            {post.estimatedWeightKg} kg
          </p>
          <p className="flex items-center gap-1.5 truncate text-[11px] text-ledger-secondary">
            <Clock size={12} className="shrink-0 text-ledger-muted" />
            <span className="truncate">{post.pickupWindow}</span>
          </p>
        </div>

        <div className="border-l border-ledger-border pl-3 text-right">
          <p className="text-[10px] font-semibold text-ledger-muted">
            {post.bidSummary.topPricePerKg !== null
              ? isSold
                ? "Final offer"
                : "Best offer"
              : "Guide rate"}
          </p>
          <p className="font-mono text-sm font-extrabold tabular-nums text-ledger-accentInk">
            {post.bidSummary.topPricePerKg !== null
              ? `৳${post.bidSummary.topPricePerKg}/kg`
              : `৳${refMin}–${refMax}/kg`}
          </p>
          {post.bidSummary.topPricePerKg !== null ? (
            <p className="font-mono text-[10px] tabular-nums text-ledger-muted">
              Guide ৳{refMin}–{refMax}
            </p>
          ) : null}
        </div>
      </div>

      {/* Inline Preview of Latest 2 Comments */}
      {post.recentComments.length > 0 ? (
        <div className="mt-3 space-y-1.5 rounded-2xl border border-ledger-border/60 bg-ledger-canvas/60 px-3 py-2.5">
          {post.recentComments.slice(0, 2).map((comment) => (
            <button
              key={comment.id}
              type="button"
              onClick={() => onOpenComments(post)}
              className="flex w-full items-start gap-2 text-left text-xs transition hover:opacity-80"
            >
              <Avatar
                initials={comment.author.initials}
                color={comment.author.avatarColor}
                size="sm"
              />
              <p className="min-w-0 flex-1 break-words leading-snug text-ledger-secondary">
                <span className="inline-flex items-center gap-1 font-bold text-ledger-ink">
                  {comment.author.displayName}
                  {comment.author.isVerifiedRecycler ? (
                    <BadgeCheck
                      size={11}
                      className="text-ledger-accentInk"
                      aria-label="Verified Recycler"
                    />
                  ) : null}
                </span>{" "}
                <span className="text-ledger-secondary">{comment.body}</span>
              </p>
            </button>
          ))}
          {post.commentCount > post.recentComments.length ? (
            <button
              type="button"
              onClick={() => onOpenComments(post)}
              className="pt-0.5 text-[11px] font-bold text-ledger-accentInk hover:underline"
            >
              View all {post.commentCount} comments
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Footer Actions */}
      <div className="mt-3">
        <PostActions
          post={post}
          viewerRole={viewerRole}
          isVerifiedRecycler={isVerifiedRecycler}
          isSuspended={isSuspended}
          onToggleLike={onToggleLike}
          onToggleSave={onToggleSave}
          onOpenComments={onOpenComments}
          onShare={onShare}
          onOpenBid={onOpenBid}
          onCancelPost={onCancelPost}
          cancelBusy={cancelBusy}
        />
      </div>
    </article>
  );
}
