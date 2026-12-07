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
  const [activePostId, setActivePostId] = useState<string | null>(null);

  const isEligible =
    Boolean(user) &&
    (user?.role === "HOUSEHOLD" || user?.role === "COLLECTOR");

  const loadThreads = useCallback(
    async (withSpinner = false) => {
      if (!isEligible) return;
      if (withSpinner) setLoading(true);
      try {
        const { response, result } = await apiFetch<{
          threads: ChatThreadSummary[];
          totalUnread?: number;
        }>("/api/chats");
        if (response.ok && result.success && result.data) {
          setThreads(result.data.threads);
          setUnreadTotal(result.data.totalUnread ?? 0);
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
        event.type === "marketplace:pickup_claimed" ||
        event.type === "marketplace:pickup_updated"
      ) {
        void loadThreads(false);
      }
      return;
    }
    if (
      event.type === "marketplace:pickup_message" ||
      event.type === "marketplace:pickup_messages_read" ||
      event.type === "marketplace:pickup_claimed" ||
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
          void loadThreads(true);
        }}
        aria-label={t.chat.inboxTitle}
        className={
          variant === "boxed"
            ? "relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface text-ledger-ink transition hover:border-ledger-forest/35"
            : "relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-ledger-ink transition hover:bg-ledger-recessed"
        }
      >
        <MessageCircle size={19} />
        {unreadTotal > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ledger-forest px-1 font-mono text-[10px] font-bold text-white">
            {unreadTotal > 9 ? "9+" : unreadTotal}
          </span>
        ) : null}
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={t.chat.inboxTitle}
      >
        <div className="space-y-2.5 pb-2">
          <p className="text-xs text-ledger-muted">{t.chat.inboxSubtitle}</p>
          {loading ? (
            <div className="space-y-2">
              <SkeletonBlock className="h-16 w-full rounded-2xl" />
              <SkeletonBlock className="h-16 w-full rounded-2xl" />
            </div>
          ) : threads.length === 0 ? (
            <div className="rounded-2xl border border-ledger-border bg-ledger-recessed/50 p-6 text-center">
              <MessageCircle className="mx-auto h-8 w-8 text-ledger-muted/60" />
              <p className="mt-2 text-sm font-bold text-ledger-ink">
                {t.chat.noThreadsTitle}
              </p>
              <p className="mt-1 text-xs text-ledger-muted">
                {t.chat.noThreadsDesc}
              </p>
            </div>
          ) : (
            threads.map((thread) => (
              <button
                key={thread.postId}
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  setOpen(false);
                  setActivePostId(thread.postId);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface p-3 text-left transition hover:border-ledger-forest/40"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar
                    initials={thread.counterpart.initials}
                    src={thread.counterpart.avatarUrl}
                    color={thread.counterpart.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-ledger-ink">
                        {thread.counterpart.displayName}
                      </span>
                      {thread.counterpart.isVerified ? (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-ledger-forest" />
                      ) : null}
                      <StatusBadge status={thread.postStatus} />
                    </div>
                    <p className="truncate text-[11px] font-medium text-ledger-secondary">
                      {thread.post.title}
                    </p>
                    <p className="truncate text-[11px] text-ledger-muted">
                      {thread.lastMessage?.body ?? thread.post.area}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[10px] text-ledger-muted">
                    {formatRelativeTime(thread.updatedAt, lang)}
                  </span>
                  {thread.unreadCount > 0 ? (
                    <span className="rounded-full bg-ledger-forest px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      {thread.unreadCount}
                    </span>
                  ) : (
                    <ChevronRight size={14} className="text-ledger-muted" />
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </BottomSheet>

      <BidChatSheet
        open={Boolean(activePostId)}
        postId={activePostId}
        onClose={() => setActivePostId(null)}
        onMessagesRead={() => void loadThreads(false)}
      />
    </>
  );
}
