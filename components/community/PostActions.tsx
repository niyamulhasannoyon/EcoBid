"use client";

import {
  Bookmark,
  Gavel,
  Heart,
  MessageCircle,
  Settings2,
  Share2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { triggerHaptic } from "@/lib/native";
import type { UserRole } from "@/types/auth";
import type { CommunityPostItem } from "@/types/community";

interface PostActionsProps {
  post: CommunityPostItem;
  viewerRole: UserRole;
  isVerifiedRecycler: boolean;
  isSuspended?: boolean;
  onToggleLike: (post: CommunityPostItem) => void;
  onToggleSave: (post: CommunityPostItem) => void;
  onOpenComments: (post: CommunityPostItem) => void;
  onShare: (post: CommunityPostItem) => void;
  onOpenBid?: (post: CommunityPostItem) => void;
  onCancelPost?: (post: CommunityPostItem) => void;
  cancelBusy?: boolean;
}

export function PostActions({
  post,
  viewerRole,
  isVerifiedRecycler,
  isSuspended = false,
  onToggleLike,
  onToggleSave,
  onOpenComments,
  onShare,
  onOpenBid,
  onCancelPost,
  cancelBusy = false,
}: PostActionsProps) {
  const [heartPopKey, setHeartPopKey] = useState(0);
  const isOpen = post.status === "OPEN";
  const showBidButton =
    viewerRole === "RECYCLER" && isOpen && Boolean(onOpenBid);
  const showOwnerManage = post.isOwner;

  return (
    <div className="space-y-2.5">
      {/* Counts Summary Row */}
      <div className="flex items-center justify-between text-[11px] text-ledger-muted">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Heart
              size={11}
              className={
                post.viewerHasLiked
                  ? "fill-ledger-crimson text-ledger-crimson"
                  : "text-ledger-muted"
              }
              aria-hidden="true"
            />
            {post.likeCount}
            {post.viewerHasLiked ? " (you)" : ""}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onOpenComments(post)}
            className="font-mono tabular-nums hover:text-ledger-ink"
          >
            {post.commentCount}{" "}
            {post.commentCount === 1 ? "comment" : "comments"}
          </button>
        </div>

        <span className="font-mono tabular-nums">
          {post.bidSummary.count}{" "}
          {post.bidSummary.count === 1 ? "bid" : "bids"}
        </span>
      </div>

      {/* Social Action Bar */}
      <div className="grid grid-cols-4 gap-1 border-t border-ledger-border/70 pt-1.5">
        <button
          type="button"
          disabled={isSuspended}
          onClick={() => {
            void triggerHaptic(post.viewerHasLiked ? "light" : "success");
            setHeartPopKey((k) => k + 1);
            onToggleLike(post);
          }}
          aria-pressed={post.viewerHasLiked}
          className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
            post.viewerHasLiked
              ? "text-ledger-crimson"
              : "text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
          }`}
        >
          <Heart
            key={heartPopKey}
            size={16}
            className={`${
              post.viewerHasLiked ? "fill-ledger-crimson" : ""
            } ${heartPopKey > 0 ? "eco-heart-pop" : ""}`}
            aria-hidden="true"
          />
          <span>Like</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void triggerHaptic("light");
            onOpenComments(post);
          }}
          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
        >
          <MessageCircle size={16} aria-hidden="true" />
          <span>Comment</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void triggerHaptic("light");
            onShare(post);
          }}
          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
        >
          <Share2 size={16} aria-hidden="true" />
          <span>Share</span>
        </button>

        <button
          type="button"
          disabled={isSuspended}
          onClick={() => {
            void triggerHaptic("light");
            onToggleSave(post);
          }}
          aria-pressed={post.viewerHasSaved}
          className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
            post.viewerHasSaved
              ? "text-ledger-accentInk"
              : "text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
          }`}
        >
          <Bookmark
            size={16}
            className={post.viewerHasSaved ? "fill-current" : ""}
            aria-hidden="true"
          />
          <span>{post.viewerHasSaved ? "Saved" : "Save"}</span>
        </button>
      </div>

      {/* Primary Conversion / Owner Controls */}
      {showBidButton ? (
        <Button
          className="w-full"
          disabled={!isVerifiedRecycler || isSuspended}
          variant={post.myBid ? "secondary" : "primary"}
          onClick={() => {
            void triggerHaptic("light");
            onOpenBid?.(post);
          }}
        >
          <Gavel size={16} aria-hidden="true" />
          {!isVerifiedRecycler
            ? "Verify NID to bid"
            : post.myBid
              ? `Update bid (৳${post.myBid.pricePerKg}/kg)`
              : "Place bid"}
        </Button>
      ) : null}

      {showOwnerManage ? (
        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/household/posts/${post.id}`}
            onClick={() => void triggerHaptic("light")}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-ledger-border bg-ledger-recessed/70 px-3 text-xs font-bold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98]"
          >
            <Settings2 size={15} aria-hidden="true" />
            Manage bids ({post.bidSummary.count})
          </Link>
          {isOpen && onCancelPost && !isSuspended ? (
            <Button
              variant="danger"
              disabled={cancelBusy}
              onClick={() => onCancelPost(post)}
              className="px-3.5 text-xs"
            >
              <Trash2 size={14} aria-hidden="true" />
              Cancel
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
