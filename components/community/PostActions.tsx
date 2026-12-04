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
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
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
  onOpenLikes?: (post: CommunityPostItem) => void;
  onShare: (post: CommunityPostItem) => void;
  onOpenBid?: (post: CommunityPostItem) => void;
  onOpenBidChat?: (post: CommunityPostItem) => void;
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
  onOpenLikes,
  onShare,
  onOpenBid,
  onOpenBidChat,
  onCancelPost,
  cancelBusy = false,
}: PostActionsProps) {
  const { lang, t } = useLanguage();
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

  const isOpen = post.status === "OPEN";
  const showBidButton =
    viewerRole === "RECYCLER" && isOpen && Boolean(onOpenBid);
  const showPostBidChatOnly =
    viewerRole === "RECYCLER" &&
    !isOpen &&
    Boolean(post.myBid) &&
    Boolean(onOpenBidChat);
  const showOwnerManage = post.isOwner;
  const myUnreadCount = post.myBid?.unreadChatCount ?? 0;
  const ownerUnreadCount = post.bidSummary.unreadChatCount ?? 0;

  return (
    <div className="space-y-2">
      {/* Primary Conversion / Owner Controls */}
      {showBidButton ? (
        post.myBid && onOpenBidChat ? (
          <div className="flex items-center gap-2">
            <Button
              className="flex-1"
              disabled={!isVerifiedRecycler || isSuspended}
              variant="secondary"
              onClick={() => {
                void triggerHaptic("light");
                onOpenBid?.(post);
              }}
            >
              <Gavel size={16} aria-hidden="true" />
              {!isVerifiedRecycler
                ? t.recycler.pendingBadge
                : `${t.recycler.updateBid} · ৳${post.myBid.pricePerKg}${t.common.perKg}`}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                void triggerHaptic("light");
                onOpenBidChat(post);
              }}
              className="relative shrink-0 px-4"
            >
              <MessageCircle size={16} aria-hidden="true" />
              <span>{t.chat.chatButton}</span>
              {myUnreadCount > 0 ? (
                <span className="ml-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1.5 font-mono text-[10px] font-extrabold tabular-nums text-emerald-950">
                  {myUnreadCount > 9 ? "9+" : myUnreadCount}
                </span>
              ) : null}
            </Button>
          </div>
        ) : (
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
              ? t.recycler.pendingBadge
              : post.myBid
                ? `${t.recycler.updateBid} · ৳${post.myBid.pricePerKg}${t.common.perKg}`
                : t.recycler.placeBid}
          </Button>
        )
      ) : null}

      {showPostBidChatOnly ? (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => {
            void triggerHaptic("light");
            onOpenBidChat?.(post);
          }}
        >
          <MessageCircle size={16} aria-hidden="true" />
          <span>{t.chat.chatWithSeller}</span>
          {myUnreadCount > 0 ? (
            <span className="ml-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-ledger-forest px-1.5 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
              {myUnreadCount > 9 ? "9+" : myUnreadCount}
            </span>
          ) : null}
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
            <span>
              {lang === "bn" ? "অফার দেখুন" : "Manage bids"} ({post.bidSummary.count})
            </span>
            {ownerUnreadCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-ledger-forest px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                <MessageCircle size={10} />
                {ownerUnreadCount > 9 ? "9+" : ownerUnreadCount}
              </span>
            ) : null}
          </Link>
          {isOpen && onCancelPost && !isSuspended ? (
            <Button
              variant="danger"
              disabled={cancelBusy}
              onClick={() => onCancelPost(post)}
              className="px-3.5 text-xs"
            >
              <Trash2 size={14} aria-hidden="true" />
              {t.common.cancel}
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Compact Social Action Bar */}
      <div className="grid grid-cols-4 gap-1 border-t border-ledger-border/70 pt-1">
        <div className="flex min-h-[42px] items-center justify-center rounded-xl transition hover:bg-ledger-recessed">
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
            className={`flex min-h-[42px] select-none items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
              post.viewerHasLiked
                ? "text-ledger-crimson"
                : "text-ledger-secondary hover:text-ledger-ink"
            }`}
          >
            <Heart
              key={heartPopKey}
              size={15}
              className={`${
                post.viewerHasLiked ? "fill-ledger-crimson" : ""
              } ${heartPopKey > 0 ? "eco-heart-pop" : ""}`}
              aria-hidden="true"
            />
          </button>
          {post.likeCount > 0 ? (
            onOpenLikes ? (
              <button
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  onOpenLikes(post);
                }}
                aria-label={`See who liked (${post.likeCount})`}
                className={`-ml-1 flex min-h-[32px] items-center rounded-lg px-1.5 font-mono text-[11px] font-semibold tabular-nums underline-offset-2 transition hover:bg-ledger-surface hover:underline active:scale-95 ${
                  post.viewerHasLiked
                    ? "text-ledger-crimson"
                    : "text-ledger-secondary hover:text-ledger-ink"
                }`}
              >
                {post.likeCount}
              </button>
            ) : (
              <span
                className={`-ml-1 pr-2 font-mono text-[11px] font-semibold tabular-nums ${
                  post.viewerHasLiked ? "text-ledger-crimson" : "text-ledger-secondary"
                }`}
              >
                {post.likeCount}
              </span>
            )
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => {
            void triggerHaptic("light");
            onOpenComments(post);
          }}
          aria-label={`Comments (${post.commentCount})`}
          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
        >
          <MessageCircle size={15} aria-hidden="true" />
          <span className="font-mono text-[11px] tabular-nums">{post.commentCount}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void triggerHaptic("light");
            onShare(post);
          }}
          aria-label="Share"
          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
        >
          <Share2 size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={isSuspended}
          onClick={() => {
            void triggerHaptic("light");
            onToggleSave(post);
          }}
          aria-pressed={post.viewerHasSaved}
          aria-label={post.viewerHasSaved ? "Saved" : "Save"}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
            post.viewerHasSaved
              ? "text-ledger-accentInk"
              : "text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
          }`}
        >
          <Bookmark
            size={15}
            className={post.viewerHasSaved ? "fill-current" : ""}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
