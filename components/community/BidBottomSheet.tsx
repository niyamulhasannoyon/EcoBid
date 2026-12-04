"use client";

import {
  CheckCircle2,
  LoaderCircle,
  MessageCircle,
  Minus,
  Plus,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import type { MarketRateItem, WasteCategory } from "@/types/marketplace";

const ETA_PRESETS = ["1 hr", "2 hrs", "Today", "Tomorrow"] as const;

export interface BidTargetPost {
  id: string;
  title: string;
  category: WasteCategory;
  estimatedWeightKg: number;
  topPricePerKg?: number | null;
  myBid?: {
    id?: string;
    pricePerKg: number;
    pickupEta: string | null;
    note: string | null;
  } | null;
}

interface BidBottomSheetProps {
  open: boolean;
  post: BidTargetPost | null;
  marketRate?: MarketRateItem;
  onClose: () => void;
  onSuccess?: () => Promise<void> | void;
  onOpenChat?: (bidId: string) => void;
}

export function BidBottomSheet({
  open,
  post,
  marketRate,
  onClose,
  onSuccess,
  onOpenChat,
}: BidBottomSheetProps) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [pricePerKg, setPricePerKg] = useState("");
  const [pickupEta, setPickupEta] = useState("2 hrs");
  const [bidNote, setBidNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submittedBidId, setSubmittedBidId] = useState<string | null>(null);

  const meta = post ? WASTE_CATEGORY_META[post.category] : null;
  const refMin = marketRate?.minPriceBdt ?? meta?.defaultMin ?? 10;
  const refMax = marketRate?.maxPriceBdt ?? meta?.defaultMax ?? 30;

  useEffect(() => {
    if (!open || !post) return;
    const defaultPrice = post.myBid
      ? post.myBid.pricePerKg
      : post.topPricePerKg
        ? post.topPricePerKg + 1
        : refMin;
    setPricePerKg(String(defaultPrice));
    setPickupEta(post.myBid?.pickupEta || "2 hrs");
    setBidNote(post.myBid?.note ?? "");
    setShowNote(Boolean(post.myBid?.note));
    setError("");
    setSubmittedBidId(null);
  }, [open, post, refMin]);

  const quickPrices = useMemo(() => {
    if (!post) return [];
    const mid = Math.round((refMin + refMax) / 2);
    const candidates = [refMin, mid, refMax];
    if (typeof post.topPricePerKg === "number" && post.topPricePerKg > 0) {
      candidates.push(post.topPricePerKg + 1, post.topPricePerKg + 2);
    }
    return Array.from(new Set(candidates.filter((v) => v >= 1)))
      .sort((a, b) => a - b)
      .slice(0, 4);
  }, [post, refMin, refMax]);

  const parsedPrice = Number(pricePerKg);
  const validPrice = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 0;
  const estimatedTotal = post ? Math.round(validPrice * post.estimatedWeightKg) : 0;

  const adjustPrice = (delta: number) => {
    void triggerHaptic("light");
    const next = Math.max(1, Math.round((validPrice + delta) * 2) / 2);
    setPricePerKg(String(next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    setBusy(true);
    setError("");
    try {
      const { response, result } = await apiFetch<{
        bid?: { id: string };
      }>(`/api/posts/${post.id}/bids`, {
        method: "POST",
        body: JSON.stringify({
          pricePerKg: Number(pricePerKg),
          pickupEta,
          note: bidNote,
        }),
      });
      if (!response.ok || !result.success) {
        setError(result.error?.message ?? "Unable to submit offer.");
        void triggerHaptic("error");
        return;
      }
      void triggerHaptic("success");
      showToast({
        title: post.myBid ? "Offer updated" : "Offer sent",
        description: `৳${pricePerKg}/kg · Est. ৳${estimatedTotal}`,
      });
      const nextBidId = result.data?.bid?.id ?? post.myBid?.id ?? null;
      if (onOpenChat && nextBidId) {
        setSubmittedBidId(nextBidId);
        if (onSuccess) void onSuccess();
      } else {
        onClose();
        if (onSuccess) await onSuccess();
      }
    } catch {
      setError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open && Boolean(post)}
      onClose={onClose}
      title={post?.title ?? t.recycler.bidSheetTitle}
      subtitle={
        post && meta
          ? `${getCategoryMeta(post.category, lang).short} · ${post.estimatedWeightKg} ${t.common.kg}`
          : undefined
      }
    >
      {post ? (
        submittedBidId && onOpenChat ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ledger-forest/12 text-ledger-accentInk">
              <CheckCircle2 size={26} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ledger-ink">
                {t.chat.bidSentChatTitle}
              </h3>
              <p className="mt-1 font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                ৳{pricePerKg}
                {t.common.perKg} · Est. ৳{estimatedTotal} · {pickupEta}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-ledger-secondary">
                {t.chat.bidSentChatSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
              >
                {t.chat.doneBtn}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const id = submittedBidId;
                  onClose();
                  onOpenChat(id);
                }}
              >
                <MessageCircle size={16} />
                {t.chat.openChatNow}
              </Button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Guide & Current Top Bid */}
          <div className="flex items-center justify-between rounded-xl border border-ledger-border bg-ledger-recessed px-3.5 py-2 text-xs">
            <span className="font-mono font-semibold tabular-nums text-ledger-secondary">
              {lang === "bn" ? "দর" : "Guide"} ৳{refMin}–{refMax}
              {t.common.perKg}
            </span>
            {typeof post.topPricePerKg === "number" ? (
              <span className="font-mono font-bold tabular-nums text-ledger-accentInk">
                {t.household.highestBid} ৳{post.topPricePerKg}
                {t.common.perKg}
              </span>
            ) : (
              <span className="font-semibold text-ledger-muted">
                {t.household.noBidsYet}
              </span>
            )}
          </div>

          {/* Price Stepper + Input */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="bid-price-input"
                className="text-xs font-semibold text-ledger-secondary"
              >
                {t.recycler.ratePerKgLabel}
              </label>
              <span className="font-mono text-xs font-bold tabular-nums text-ledger-forest">
                {t.recycler.estimatedTotal} ≈ ৳{estimatedTotal}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease price"
                onClick={() => adjustPrice(-1)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-recessed text-ledger-ink transition active:scale-95"
              >
                <Minus size={16} />
              </button>
              <input
                id="bid-price-input"
                type="number"
                step="0.5"
                min="1"
                required
                inputMode="decimal"
                value={pricePerKg}
                onChange={(e) => setPricePerKg(e.target.value)}
                className="h-12 min-w-0 flex-1 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-center font-mono text-lg font-extrabold tabular-nums text-ledger-ink outline-none focus:border-ledger-forest focus:ring-4 focus:ring-ledger-ringFocus"
              />
              <button
                type="button"
                aria-label="Increase price"
                onClick={() => adjustPrice(1)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-ledger-border bg-ledger-recessed text-ledger-ink transition active:scale-95"
              >
                <Plus size={16} />
              </button>
            </div>

            {/* 1-tap Quick Price Chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {quickPrices.map((val) => {
                const selected = validPrice === val;
                const isBeatTop =
                  typeof post.topPricePerKg === "number" &&
                  val > post.topPricePerKg;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      void triggerHaptic("light");
                      setPricePerKg(String(val));
                    }}
                    className={`h-8 rounded-lg border px-2.5 font-mono text-xs font-bold tabular-nums transition active:scale-95 ${
                      selected
                        ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                        : isBeatTop
                          ? "border-ledger-forest/40 bg-ledger-forest/10 text-ledger-accentInk"
                          : "border-ledger-border bg-ledger-recessed/70 text-ledger-secondary"
                    }`}
                  >
                    ৳{val}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1-tap Pickup ETA */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-ledger-secondary">
              Pickup ETA
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {ETA_PRESETS.map((eta) => {
                const active = pickupEta === eta;
                return (
                  <button
                    key={eta}
                    type="button"
                    onClick={() => {
                      void triggerHaptic("light");
                      setPickupEta(eta);
                    }}
                    className={`h-10 rounded-xl border text-xs font-bold transition active:scale-95 ${
                      active
                        ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                        : "border-ledger-border bg-ledger-recessed/60 text-ledger-secondary"
                    }`}
                  >
                    {eta}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Note Toggle */}
          {showNote ? (
            <TextareaField
              label="Note (optional)"
              placeholder="Short note..."
              value={bidNote}
              onChange={(e) => setBidNote(e.target.value)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowNote(true)}
              className="text-xs font-semibold text-ledger-accentInk hover:underline"
            >
              + Add note
            </button>
          )}

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2 text-xs font-medium text-ledger-crimson"
            >
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-2">
            {post.myBid?.id && onOpenChat ? (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  const id = post.myBid?.id;
                  if (!id) return;
                  onClose();
                  onOpenChat(id);
                }}
                className="shrink-0"
              >
                <MessageCircle size={16} />
                {t.chat.chatButton}
              </Button>
            ) : null}
            <Button type="submit" disabled={busy} className="flex-1">
              {busy ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />{" "}
                  {t.recycler.submittingBid}
                </>
              ) : post.myBid ? (
                `${t.recycler.updateBid} · ৳${estimatedTotal}`
              ) : (
                `${t.recycler.submitBid} · ৳${estimatedTotal}`
              )}
            </Button>
          </div>
        </form>
        )
      ) : null}
    </BottomSheet>
  );
}
