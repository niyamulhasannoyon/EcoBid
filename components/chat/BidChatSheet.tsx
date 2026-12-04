"use client";

import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCheck,
  Gavel,
  LoaderCircle,
  Lock,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Avatar } from "@/components/community/Avatar";
import { useLanguage } from "@/components/i18n/language-provider";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { BID_CHAT_MAX_LENGTH } from "@/lib/chat-constants";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import {
  broadcastRealtimeEvent,
  isSignalOnlyEvent,
  useRealtimeEvents,
} from "@/lib/use-realtime";
import type { BidChatMessageItem, BidChatThreadContext } from "@/types/chat";

interface BidChatSheetProps {
  open: boolean;
  bidId: string | null;
  onClose: () => void;
  onMessagesRead?: (bidId: string) => void;
  onOfferAccepted?: () => Promise<void> | void;
  onRequestUpdateBid?: (thread: BidChatThreadContext) => void;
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
  bidId,
  onClose,
  onMessagesRead,
  onOfferAccepted,
  onRequestUpdateBid,
}: BidChatSheetProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [thread, setThread] = useState<BidChatThreadContext | null>(null);
  const [messages, setMessages] = useState<BidChatMessageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [acceptBusy, setAcceptBusy] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const shouldScrollToEndRef = useRef(false);
  const previousCountRef = useRef(0);

  const markRead = useCallback(
    async (targetBidId: string) => {
      try {
        const { response, result } = await apiFetch<{ updatedCount: number }>(
          `/api/bids/${targetBidId}/messages/read`,
          { method: "POST" },
        );
        if (response.ok && result.success) {
          onMessagesRead?.(targetBidId);
        }
      } catch {
        // Non-blocking read receipt sync
      }
    },
    [onMessagesRead],
  );

  const loadThread = useCallback(
    async (silent = false) => {
      if (!bidId) return;
      if (!silent) {
        setLoading(true);
        setLoadError("");
      }
      try {
        const { response, result } = await apiFetch<{
          thread: BidChatThreadContext;
          messages: BidChatMessageItem[];
        }>(`/api/bids/${bidId}/messages`);
        if (!response.ok || !result.success || !result.data) {
          if (!silent) {
            setLoadError(result.error?.message ?? "Unable to load chat.");
          }
          return;
        }
        setThread(result.data.thread);
        setMessages(result.data.messages);
        setLoadError("");

        const hasUnreadIncoming = result.data.messages.some(
          (m) => !m.isMine && m.kind === "TEXT" && m.readAt === null,
        );
        if (hasUnreadIncoming) {
          void markRead(bidId);
        }
      } catch {
        if (!silent) {
          setLoadError("Connection error. Try again.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [bidId, markRead],
  );

  useEffect(() => {
    if (open && bidId) {
      setBody("");
      setFormError("");
      previousCountRef.current = 0;
      shouldScrollToEndRef.current = true;
      void loadThread(false);
    } else if (!open) {
      setThread(null);
      setMessages([]);
      setLoadError("");
    }
  }, [open, bidId, loadThread]);

  useEffect(() => {
    if (!open) return;
    if (shouldScrollToEndRef.current || messages.length > previousCountRef.current) {
      shouldScrollToEndRef.current = false;
      listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    previousCountRef.current = messages.length;
  }, [open, messages.length]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (!bidId || !open) return;
      if (isSignalOnlyEvent(event)) {
        if (
          (event.type === "marketplace:bid_message" ||
            event.type === "marketplace:bid_messages_read") &&
          event.payload.bidId === bidId
        ) {
          void loadThread(true);
        } else if (
          (event.type === "marketplace:bid_accepted" ||
            event.type === "marketplace:pickup_updated" ||
            event.type === "community:post_updated") &&
          thread?.postId === event.payload.postId
        ) {
          void loadThread(true);
        }
        return;
      }

      if (
        (event.type === "marketplace:bid_message" ||
          event.type === "marketplace:bid_messages_read") &&
        event.payload.bidId === bidId
      ) {
        void loadThread(true);
      } else if (
        (event.type === "marketplace:bid_accepted" ||
          event.type === "marketplace:pickup_updated" ||
          event.type === "community:post_updated") &&
        thread?.postId === event.payload.postId
      ) {
        void loadThread(true);
      }
    },
    open && Boolean(bidId),
  );

  useForegroundPolling(
    () => loadThread(true),
    sseConnected ? 12_000 : 2_500,
    open && Boolean(bidId),
  );

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!bidId || !thread?.canSend || sending) return;
    const trimmed = body.trim();
    if (!trimmed) return;

    setSending(true);
    setFormError("");
    try {
      const { response, result } = await apiFetch<{
        message: BidChatMessageItem;
      }>(`/api/bids/${bidId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: trimmed }),
      });

      if (!response.ok || !result.success || !result.data) {
        setFormError(result.error?.message ?? "Unable to send message.");
        void triggerHaptic("error");
        return;
      }

      const created = result.data.message;
      shouldScrollToEndRef.current = true;
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
      );
      setBody("");
      void triggerHaptic("light");
      if (user?.id && thread) {
        broadcastRealtimeEvent({
          type: "marketplace:bid_message",
          payload: {
            bidId,
            postId: thread.postId,
            senderId: user.id,
            recipientId: thread.counterpart.id,
            messageId: created.id,
          },
        });
      }
    } catch {
      setFormError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setSending(false);
    }
  };

  const handleAcceptFromChat = async () => {
    if (!thread || acceptBusy) return;
    setAcceptBusy(true);
    setFormError("");
    try {
      const { response, result } = await apiFetch<{
        pickupOtp: string;
      }>(`/api/posts/${thread.postId}/accept-bid`, {
        method: "POST",
        body: JSON.stringify({ bidId: thread.bidId }),
      });

      if (!response.ok || !result.success || !result.data) {
        setFormError(result.error?.message ?? "Unable to accept offer.");
        void triggerHaptic("error");
        return;
      }

      void triggerHaptic("success");
      showToast({
        title: lang === "bn" ? "অফার গৃহীত হয়েছে" : "Bid accepted",
        description:
          lang === "bn"
            ? `পিকআপ ওটিপি: ${result.data.pickupOtp}`
            : `Pickup code ${result.data.pickupOtp} ready.`,
      });
      await loadThread(true);
      await onOfferAccepted?.();
    } catch {
      setFormError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setAcceptBusy(false);
    }
  };

  const quickReplies = useMemo(() => {
    if (!thread) return [];
    return thread.viewerIsSeller
      ? [
          t.chat.quickSeller1,
          t.chat.quickSeller2,
          t.chat.quickSeller3,
          t.chat.quickSeller4,
        ]
      : [
          t.chat.quickRecycler1,
          t.chat.quickRecycler2,
          t.chat.quickRecycler3,
          t.chat.quickRecycler4,
        ];
  }, [thread, t.chat]);

  const messagesWithDays = useMemo(() => {
    const items: Array<
      | { kind: "day"; key: string; label: string }
      | { kind: "msg"; msg: BidChatMessageItem }
    > = [];
    let lastDayKey = "";

    for (const msg of messages) {
      const d = new Date(msg.createdAt);
      const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (dayKey !== lastDayKey) {
        lastDayKey = dayKey;
        items.push({
          kind: "day",
          key: `day-${dayKey}`,
          label: formatDayLabel(
            msg.createdAt,
            lang,
            t.chat.todayLabel,
            t.chat.yesterdayLabel,
          ),
        });
      }
      items.push({ kind: "msg", msg });
    }
    return items;
  }, [messages, lang, t.chat.todayLabel, t.chat.yesterdayLabel]);

  const sheetTitle = thread
    ? thread.counterpart.displayName
    : t.chat.inboxTitle;
  const sheetSubtitle = thread
    ? `${thread.post.title} · ${thread.post.estimatedWeightKg} ${t.common.kg}`
    : undefined;

  const composerFooter = !thread ? null : !thread.canSend ? (
    <div className="flex items-center gap-2 rounded-xl border border-ledger-border bg-ledger-recessed px-3 py-2.5 text-xs font-medium text-ledger-secondary">
      <Lock size={14} className="shrink-0 text-ledger-muted" />
      <span>{thread.readOnlyReason ?? t.chat.readOnlyTitle}</span>
    </div>
  ) : (
    <form onSubmit={handleSend} className="space-y-2">
      {formError ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-2.5 py-1.5 text-[11px] font-medium text-ledger-crimson"
        >
          <AlertCircle size={13} className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </p>
      ) : null}

      <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {quickReplies.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setBody((prev) =>
                prev.trim() ? `${prev.trim()} ${preset}` : preset,
              );
              void triggerHaptic("light");
              inputRef.current?.focus();
            }}
            className="shrink-0 rounded-full border border-ledger-border bg-ledger-recessed px-2.5 py-1 text-[11px] font-medium text-ledger-secondary transition hover:border-ledger-forest/40 hover:bg-ledger-canvas hover:text-ledger-ink active:scale-95"
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            if (formError) setFormError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (body.trim() && !sending) {
                void handleSend();
              }
            }
          }}
          maxLength={BID_CHAT_MAX_LENGTH}
          rows={1}
          placeholder={t.chat.writeMessage}
          aria-label={t.chat.writeMessage}
          className="max-h-28 min-h-[42px] flex-1 resize-none rounded-2xl border border-ledger-border bg-ledger-recessed/80 px-3.5 py-2.5 text-sm text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
        />
        <Button
          type="submit"
          disabled={sending || !body.trim()}
          aria-label={t.chat.sendMessage}
          className="!h-[42px] !min-h-[42px] !w-[42px] shrink-0 !rounded-2xl !px-0"
        >
          {sending ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <Send size={16} />
          )}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-2 px-1 text-[10px] text-ledger-muted">
        <span className="flex items-center gap-1 truncate">
          <ShieldCheck size={11} className="shrink-0 text-ledger-accentInk" />
          <span className="truncate">
            {thread.contactSharingUnlocked
              ? t.chat.contactUnlockedHint
              : t.chat.privacyHintPending}
          </span>
        </span>
        {body.length > 0 ? (
          <span className="shrink-0 font-mono tabular-nums">
            {body.length}/{BID_CHAT_MAX_LENGTH}
          </span>
        ) : null}
      </div>
    </form>
  );

  return (
    <BottomSheet
      open={open && Boolean(bidId)}
      onClose={onClose}
      title={sheetTitle}
      subtitle={sheetSubtitle}
      bodyClassName="!px-0 !pt-0"
      headerExtra={
        thread ? (
          <div className="flex items-center gap-1.5">
            {thread.counterpart.isVerified ? (
              <BadgeCheck
                size={15}
                aria-label="Verified"
                className="shrink-0 text-ledger-accentInk"
              />
            ) : null}
            {thread.counterpart.phone ? (
              <a
                href={`tel:${thread.counterpart.phone}`}
                onClick={() => void triggerHaptic("light")}
                aria-label={`${t.chat.callCounterpart} ${thread.counterpart.displayName}`}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-ledger-glassBorder bg-ledger-forest/10 px-2.5 text-[11px] font-bold text-ledger-accentInk transition active:scale-95"
              >
                <Phone size={12} />
                {t.chat.callCounterpart}
              </a>
            ) : null}
          </div>
        ) : null
      }
      footer={composerFooter}
    >
      {loading && !thread ? (
        <div className="space-y-3 p-4">
          <SkeletonBlock className="h-16 w-full rounded-2xl" />
          <SkeletonBlock className="h-12 w-3/4 rounded-2xl" />
          <SkeletonBlock className="ml-auto h-12 w-2/3 rounded-2xl" />
        </div>
      ) : loadError || !thread ? (
        <div className="p-6 text-center">
          <p className="text-xs font-semibold text-ledger-crimson">
            {loadError || "Unable to load conversation."}
          </p>
          <Button
            size="small"
            variant="secondary"
            className="mt-3"
            onClick={() => void loadThread(false)}
          >
            {t.common.retry}
          </Button>
        </div>
      ) : (
        <div>
          {/* Sticky Offer & Counterpart Context Strip */}
          <div className="sticky top-0 z-10 border-b border-ledger-border bg-ledger-surface/95 px-4 py-2.5 backdrop-blur">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar
                  initials={thread.counterpart.initials}
                  color={thread.counterpart.avatarColor}
                  src={thread.counterpart.avatarUrl}
                  size="sm"
                  label={thread.counterpart.displayName}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-extrabold tabular-nums text-ledger-accentInk">
                      ৳{thread.pricePerKg}
                      {t.common.perKg}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-ledger-muted">
                      (~৳{thread.estimatedTotalBdt})
                    </span>
                    {thread.pickupEta ? (
                      <span className="text-[11px] text-ledger-secondary">
                        · {thread.pickupEta}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ledger-muted">
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          WASTE_CATEGORY_META[thread.post.category].swatchColor,
                      }}
                    />
                    <span>{getCategoryMeta(thread.post.category, lang).short}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Star
                        size={10}
                        className="fill-amber-400 text-amber-500"
                      />
                      {thread.counterpart.ratingCount > 0
                        ? thread.counterpart.ratingAvg.toFixed(1)
                        : "New"}
                    </span>
                    <span>·</span>
                    <span className="truncate">{thread.post.address}</span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {thread.viewerIsSeller &&
                thread.postStatus === "OPEN" &&
                thread.bidStatus === "PENDING" ? (
                  <Button
                    size="small"
                    disabled={acceptBusy}
                    onClick={() => void handleAcceptFromChat()}
                    className="!h-8 !min-h-[32px] !rounded-xl !px-2.5 !text-[11px]"
                  >
                    {acceptBusy ? (
                      <LoaderCircle size={12} className="animate-spin" />
                    ) : (
                      <Check size={12} />
                    )}
                    {t.chat.acceptOfferCta}
                  </Button>
                ) : !thread.viewerIsSeller &&
                  thread.postStatus === "OPEN" &&
                  thread.bidStatus === "PENDING" &&
                  onRequestUpdateBid ? (
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => onRequestUpdateBid(thread)}
                    className="!h-8 !min-h-[32px] !rounded-xl !px-2.5 !text-[11px]"
                  >
                    <Gavel size={12} />
                    {t.chat.updateOfferCta}
                  </Button>
                ) : (
                  <StatusBadge status={thread.bidStatus} />
                )}
              </div>
            </div>

            {thread.bidNote ? (
              <p className="mt-2 rounded-xl border border-ledger-border/70 bg-ledger-recessed/75 px-2.5 py-1.5 text-[11px] text-ledger-secondary">
                <span className="font-semibold text-ledger-ink">
                  {lang === "bn" ? "অফার নোট: " : "Offer note: "}
                </span>
                {thread.bidNote}
              </p>
            ) : null}
          </div>

          {/* Messages Stream */}
          <div className="space-y-2.5 px-4 py-3.5">
            {messagesWithDays.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-ledger-recessed/65 px-4 py-10 text-center">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-ledger-surface text-ledger-accentInk shadow-sm">
                  <MessageCircle size={18} />
                </div>
                <p className="text-sm font-bold text-ledger-ink">
                  {t.chat.emptyMessagesTitle}
                </p>
                <p className="mt-0.5 max-w-[260px] text-xs text-ledger-muted">
                  {t.chat.emptyMessagesDesc}
                </p>
              </div>
            ) : (
              messagesWithDays.map((entry) => {
                if (entry.kind === "day") {
                  return (
                    <div
                      key={entry.key}
                      className="flex items-center justify-center py-1"
                    >
                      <span className="rounded-full bg-ledger-recessed px-2.5 py-0.5 text-[10px] font-semibold text-ledger-muted">
                        {entry.label}
                      </span>
                    </div>
                  );
                }

                const msg = entry.msg;
                if (msg.kind === "SYSTEM") {
                  return (
                    <div
                      key={msg.id}
                      className="flex items-center justify-center py-0.5"
                    >
                      <span className="rounded-full border border-ledger-border/70 bg-ledger-recessed/80 px-3 py-1 text-center text-[11px] font-medium text-ledger-secondary">
                        {msg.body}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.isMine ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed shadow-sm ${
                        msg.isMine
                          ? "rounded-br-md bg-ledger-forest text-ledger-forestInk"
                          : "rounded-bl-md border border-ledger-border bg-ledger-recessed text-ledger-ink"
                      }`}
                    >
                      {msg.body}
                    </div>
                    <div className="mt-1 flex items-center gap-1 px-1 text-[10px] text-ledger-muted">
                      <span className="font-mono tabular-nums">
                        {formatMessageTime(msg.createdAt, lang)}
                      </span>
                      {msg.isMine ? (
                        msg.readAt ? (
                          <CheckCheck
                            size={12}
                            aria-label={t.chat.seenLabel}
                            className="text-ledger-accentInk"
                          />
                        ) : (
                          <Check
                            size={12}
                            aria-label={t.chat.sentLabel}
                            className="text-ledger-muted"
                          />
                        )
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
