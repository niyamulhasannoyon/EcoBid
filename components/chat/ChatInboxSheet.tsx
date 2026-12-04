"use client";

import { BadgeCheck, ChevronRight, MessageCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BidChatSheet } from "@/components/chat/BidChatSheet";
import { Avatar } from "@/components/community/Avatar";
import { useLanguage } from "@/components/i18n/language-provider";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/community-config";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { isSignalOnlyEvent, useRealtimeEvents } from "@/lib/use-realtime";
import type { ChatThreadSummary } from "@/types/chat";

export function ChatInboxButton({
  variant = "ghost",
}: {
  variant?: "boxed" | "ghost";
} = {}) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeBidId, setActiveBidId] = useState<string | null>(null);

  const isEligible =
    Boolean(user) &&
    (user?.role === "HOUSEHOLD" || user?.role === "RECYCLER");

  const loadThreads = useCallback(
    async (withSpinner = false) => {
      if (!isEligible) return;
      if (withSpinner) setLoading(true);
      try {
        const { response, result } = await apiFetch<{
          threads: ChatThreadSummary[];
          totalUnreadCount: number;
        }>("/api/chats");
        if (response.ok && result.success && result.data) {
          setThreads(result.data.threads);
          setUnreadTotal(result.data.totalUnreadCount);
        }
      } finally {
        setLoading(false);
      }
    },
    [isEligible],
  );

  useEffect(() => {
    if (isEligible) {
      void loadThreads(false);
    }
  }, [isEligible, loadThreads]);

  const sseConnected = useRealtimeEvents((event) => {
    if (!isEligible) return;
    if (isSignalOnlyEvent(event)) {
      if (
        event.type === "marketplace:bid_message" ||
        event.type === "marketplace:bid_messages_read" ||
        event.type === "marketplace:bid_created" ||
        event.type === "marketplace:bid_accepted" ||
        event.type === "marketplace:pickup_updated"
      ) {
        void loadThreads(false);
      }
      return;
    }
    if (
      event.type === "marketplace:bid_message" ||
      event.type === "marketplace:bid_messages_read" ||
      event.type === "marketplace:bid_created" ||
      event.type === "marketplace:bid_accepted" ||
      event.type === "marketplace:pickup_updated"
    ) {
      void loadThreads(false);
    }
  }, isEligible);

  useForegroundPolling(
    () => loadThreads(false),
    sseConnected ? 20_000 : 5_000,
    isEligible,
  );

  if (!isEligible) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void triggerHaptic("light");
          setOpen(true);
          void loadThreads(threads.length === 0);
        }}
        aria-label={
          unreadTotal > 0
            ? `${t.chat.inboxTitle} (${unreadTotal} ${t.chat.unreadLabel})`
            : t.chat.inboxTitle
        }
        className={
          variant === "ghost"
            ? "relative flex h-10 w-10 items-center justify-center rounded-full text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
            : "relative flex h-10 w-10 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-secondary transition hover:border-ledger-forest/30 hover:bg-ledger-recessed hover:text-ledger-ink active:scale-95"
        }
      >
        {variant === "ghost" ? (
          <span className="relative inline-flex items-center justify-center">
            <MessageCircle size={18} />
            {unreadTotal > 0 ? (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[9px] font-bold tabular-nums text-ledger-forestInk ring-2 ring-ledger-canvas">
                {unreadTotal > 9 ? "9+" : unreadTotal}
              </span>
            ) : null}
          </span>
        ) : (
          <>
            <MessageCircle size={16} />
            {unreadTotal > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk shadow-sm">
                {unreadTotal > 9 ? "9+" : unreadTotal}
              </span>
            ) : null}
          </>
        )}
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={t.chat.inboxTitle}
        subtitle={
          unreadTotal > 0
            ? `${unreadTotal} ${t.chat.unreadLabel}`
            : t.chat.inboxSubtitle
        }
      >
        <div className="space-y-2.5">
          {loading ? (
            <div className="space-y-2.5">
              <SkeletonBlock className="h-20 w-full rounded-2xl" />
              <SkeletonBlock className="h-20 w-full rounded-2xl" />
            </div>
          ) : threads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl bg-ledger-recessed/70 px-4 py-10 text-center">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-ledger-surface text-ledger-muted shadow-sm">
                <MessageCircle size={18} />
              </div>
              <p className="text-sm font-bold text-ledger-ink">
                {t.chat.noThreadsTitle}
              </p>
              <p className="mt-1 max-w-[260px] text-xs text-ledger-muted">
                {t.chat.noThreadsDesc}
              </p>
            </div>
          ) : (
            threads.map((thread) => {
              const hasUnread = thread.unreadCount > 0;
              const catMeta = WASTE_CATEGORY_META[thread.post.category];
              return (
                <button
                  key={thread.bidId}
                  type="button"
                  onClick={() => {
                    void triggerHaptic("light");
                    setOpen(false);
                    setActiveBidId(thread.bidId);
                  }}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                    hasUnread
                      ? "border-ledger-glassBorder bg-ledger-forest/8"
                      : "border-ledger-border bg-ledger-surface hover:bg-ledger-recessed/50"
                  }`}
                >
                  <Avatar
                    initials={thread.counterpart.initials}
                    color={thread.counterpart.avatarColor}
                    src={thread.counterpart.avatarUrl}
                    size="md"
                    label={thread.counterpart.displayName}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1">
                        <span className="truncate text-xs font-bold text-ledger-ink">
                          {thread.counterpart.displayName}
                        </span>
                        {thread.counterpart.isVerified ? (
                          <BadgeCheck
                            size={13}
                            className="shrink-0 text-ledger-accentInk"
                          />
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[10px] text-ledger-muted">
                        {formatRelativeTime(thread.updatedAt, lang)}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ledger-secondary">
                      <span
                        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: catMeta.swatchColor }}
                      />
                      <span className="truncate font-medium">
                        {thread.post.title}
                      </span>
                      <span className="shrink-0 font-mono font-bold tabular-nums text-ledger-accentInk">
                        · ৳{thread.pricePerKg}/kg
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-xs ${
                          hasUnread
                            ? "font-semibold text-ledger-ink"
                            : "text-ledger-muted"
                        }`}
                      >
                        {thread.lastMessage
                          ? thread.lastMessage.body
                          : lang === "bn"
                            ? "কথোপকথন শুরু করতে ট্যাপ করুন"
                            : "Tap to start chatting"}
                      </p>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {hasUnread ? (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-ledger-forest px-1.5 font-mono text-[10px] font-bold tabular-nums text-ledger-forestInk">
                            {thread.unreadCount > 9 ? "9+" : thread.unreadCount}
                          </span>
                        ) : (
                          <StatusBadge status={thread.bidStatus} />
                        )}
                        <ChevronRight size={14} className="text-ledger-muted" />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </BottomSheet>

      <BidChatSheet
        open={Boolean(activeBidId)}
        bidId={activeBidId}
        onClose={() => setActiveBidId(null)}
        onMessagesRead={() => void loadThreads(false)}
        onOfferAccepted={() => loadThreads(false)}
      />
    </>
  );
}
