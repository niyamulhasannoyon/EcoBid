"use client";

import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCheck,
  LoaderCircle,
  Lock,
  MessageCircle,
  Phone,
  Send,
  Star,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Avatar } from "@/components/community/Avatar";
import { useLanguage } from "@/components/i18n/language-provider";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { BID_CHAT_MAX_LENGTH } from "@/lib/chat-constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import {
  isSignalOnlyEvent,
  useRealtimeEvents,
} from "@/lib/use-realtime";
import type {
  PickupChatMessageItem,
  PickupChatThreadContext,
} from "@/types/chat";

interface PickupChatSheetProps {
  open: boolean;
  postId: string | null;
  onClose: () => void;
  onMessagesRead?: (postId: string) => void;
}

function formatMessageTime(iso: string, locale: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDayLabel(
  iso: string,
  locale: string,
  todayLabel: string,
  yesterdayLabel: string,
): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfMsgDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();

  const diffDays = Math.round((startOfToday - startOfMsgDay) / 86_400_000);
  if (diffDays === 0) return todayLabel;
  if (diffDays === 1) return yesterdayLabel;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function BidChatSheet({
  open,
  postId,
  onClose,
  onMessagesRead,
}: PickupChatSheetProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [thread, setThread] = useState<PickupChatThreadContext | null>(null);
  const [messages, setMessages] = useState<PickupChatMessageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const onMessagesReadRef = useRef(onMessagesRead);
  onMessagesReadRef.current = onMessagesRead;

  const loadMessages = useCallback(
    async (targetPostId: string, withSpinner = false) => {
      if (withSpinner) setLoading(true);
      setLoadError("");
      try {
        const { response, result } = await apiFetch<{
          thread: PickupChatThreadContext;
          messages: PickupChatMessageItem[];
        }>(`/api/posts/${encodeURIComponent(targetPostId)}/messages?markRead=true`);

        if (!response.ok || !result.success || !result.data) {
          setLoadError(result.error?.message ?? "Unable to load messages.");
          return;
        }

        setThread(result.data.thread);
        setMessages(result.data.messages);
        onMessagesReadRef.current?.(targetPostId);
      } catch {
        setLoadError("Network error while loading messages.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!open || !postId) {
      setThread(null);
      setMessages([]);
      setLoadError("");
      setBody("");
      return;
    }
    void loadMessages(postId, true);
  }, [open, postId, loadMessages]);

  useEffect(() => {
    if (!open || messages.length === 0) return;
    const timer = window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, messages.length]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (!open || !postId) return;
      if (isSignalOnlyEvent(event)) {
        if (event.payload.postId === postId) {
          void loadMessages(postId, false);
        }
        return;
      }
      if (
        (event.type === "marketplace:pickup_message" ||
          event.type === "marketplace:pickup_messages_read" ||
          event.type === "marketplace:pickup_updated") &&
        event.payload.postId === postId
      ) {
        void loadMessages(postId, false);
      }
    },
    open && Boolean(postId),
  );

  useForegroundPolling(
    () => (postId ? loadMessages(postId, false) : Promise.resolve()),
    sseConnected ? 15_000 : 3_500,
    open && Boolean(postId),
  );

  const handleSend = async (textOverride?: string) => {
    if (!postId || sending) return;
    const text = (textOverride ?? body).trim();
    if (!text) return;

    setSending(true);
    void triggerHaptic("light");

    const { response, result } = await apiFetch<{
      message: PickupChatMessageItem;
    }>(`/api/posts/${encodeURIComponent(postId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ body: text }),
    });

    setSending(false);
    if (!response.ok || !result.success || !result.data) {
      showToast({
        title: result.error?.message ?? "Unable to send message.",
        tone: "danger",
      });
      return;
    }

    if (!textOverride) {
      setBody("");
    }
    setMessages((prev) =>
      prev.some((m) => m.id === result.data!.message.id)
        ? prev
        : [...prev, result.data!.message],
    );
  };

  const quickReplies = useMemo(() => {
    if (user?.role === "HOUSEHOLD") {
      return [
        t.chat.quickSeller1,
        t.chat.quickSeller2,
        t.chat.quickSeller3,
        t.chat.quickSeller4,
      ];
    }
    return [
      t.chat.quickCollector1,
      t.chat.quickCollector2,
      t.chat.quickCollector3,
      t.chat.quickCollector4,
    ];
  }, [user?.role, t]);

  const catMeta = thread ? getCategoryMeta(thread.post.category, lang) : null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={thread?.counterpart.displayName ?? t.chat.chatButton}
    >
      <div className="flex max-h-[75vh] flex-col">
        {loading ? (
          <div className="space-y-3 py-4">
            <SkeletonBlock className="h-16 w-full rounded-2xl" />
            <SkeletonBlock className="h-24 w-3/4 rounded-2xl" />
            <SkeletonBlock className="ml-auto h-16 w-2/3 rounded-2xl" />
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <AlertCircle className="h-7 w-7 text-red-500" />
            <p className="text-sm text-ledger-secondary">{loadError}</p>
          </div>
        ) : thread ? (
          <>
            {/* Counterpart & Post Context Header */}
            <div className="mb-3 rounded-2xl border border-ledger-border bg-ledger-recessed/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar
                    initials={thread.counterpart.initials}
                    src={thread.counterpart.avatarUrl}
                    color={thread.counterpart.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-xs font-bold text-ledger-ink">
                        {thread.counterpart.displayName}
                      </span>
                      {thread.counterpart.isVerified ? (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-ledger-forest" />
                      ) : null}
                    </div>
                    <p className="flex items-center gap-1 text-[11px] text-ledger-muted">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {thread.counterpart.ratingAvg.toFixed(1)} ·{" "}
                      {catMeta?.short ?? thread.post.category} (
                      {thread.post.estimatedWeightKg} kg)
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={thread.postStatus} />
                  {thread.counterpart.phone ? (
                    <a
                      href={`tel:${thread.counterpart.phone}`}
                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-ledger-forest px-2.5 text-[11px] font-bold text-white"
                    >
                      <Phone size={12} />
                      {t.chat.callCounterpart}
                    </a>
                  ) : null}
                </div>
              </div>
              <p className="mt-1.5 truncate text-[11px] text-ledger-secondary">
                {thread.post.title} · {thread.post.address}
              </p>
            </div>

            {/* Messages List */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-1 py-2">
              {messages.length === 0 ? (
                <div className="py-10 text-center">
                  <MessageCircle className="mx-auto h-8 w-8 text-ledger-muted/60" />
                  <p className="mt-2 text-xs font-bold text-ledger-ink">
                    {t.chat.emptyMessagesTitle}
                  </p>
                  <p className="mt-1 text-[11px] text-ledger-muted">
                    {t.chat.emptyMessagesDesc}
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const prevMsg = idx > 0 ? messages[idx - 1] : null;
                  const showDay =
                    !prevMsg ||
                    new Date(prevMsg.createdAt).toDateString() !==
                      new Date(msg.createdAt).toDateString();

                  return (
                    <div key={msg.id}>
                      {showDay ? (
                        <div className="my-2 text-center">
                          <span className="rounded-full bg-ledger-recessed px-2.5 py-0.5 text-[10px] font-semibold text-ledger-muted">
                            {formatDayLabel(
                              msg.createdAt,
                              lang,
                              t.chat.todayLabel,
                              t.chat.yesterdayLabel,
                            )}
                          </span>
                        </div>
                      ) : null}

                      {msg.kind === "SYSTEM" ? (
                        <div className="my-1.5 text-center">
                          <span className="inline-block rounded-full border border-ledger-border bg-ledger-surface px-3 py-1 text-[11px] font-medium text-ledger-secondary">
                            {msg.body}
                          </span>
                        </div>
                      ) : (
                        <div
                          className={`flex flex-col ${
                            msg.isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                              msg.isMine
                                ? "rounded-br-md bg-ledger-forest text-white"
                                : "rounded-bl-md border border-ledger-border bg-ledger-surface text-ledger-ink"
                            }`}
                          >
                            {msg.body}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[10px] text-ledger-muted">
                            <span>{formatMessageTime(msg.createdAt, lang)}</span>
                            {msg.isMine ? (
                              msg.readAt ? (
                                <CheckCheck className="h-3 w-3 text-ledger-forest" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={listEndRef} />
            </div>

            {/* Composer or Read-Only Banner */}
            {thread.canSend ? (
              <div className="mt-2 space-y-2 border-t border-ledger-border pt-2.5">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => void handleSend(qr)}
                      className="shrink-0 rounded-full border border-ledger-border bg-ledger-recessed px-2.5 py-1 text-[11px] font-medium text-ledger-secondary hover:text-ledger-ink"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={BID_CHAT_MAX_LENGTH}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={t.chat.writeMessage}
                    className="h-10 flex-1 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs text-ledger-ink placeholder:text-ledger-muted focus:border-ledger-forest focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !body.trim()}
                    aria-label={t.chat.sendMessage}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ledger-forest text-white disabled:opacity-50"
                  >
                    {sending ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send size={15} />
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-ledger-border bg-ledger-recessed px-3 py-2.5 text-xs text-ledger-muted">
                <Lock size={14} />
                <span>{thread.readOnlyReason ?? t.chat.readOnlyTitle}</span>
              </div>
            )}
          </>
        ) : null}
      </div>
    </BottomSheet>
  );
}
