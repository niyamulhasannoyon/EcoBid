"use client";

import { ChevronRight, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { WasteCategoryGlyph } from "@/components/marketing/waste-category-glyph";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import type { MarketRateItem } from "@/types/marketplace";

interface MarketRatesStripProps {
  rates: MarketRateItem[];
}

export function MarketRatesStrip({ rates }: MarketRatesStripProps) {
  const { lang, t } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (rates.length === 0) return null;

  return (
    <>
      <section aria-label={t.welcome.liveRatesTitle}>
        <div className="flex items-center gap-2 rounded-2xl border border-ledger-border bg-ledger-surface px-2.5 py-1.5 shadow-ledger">
          <div className="flex shrink-0 items-center gap-1 border-r border-ledger-border/80 pr-2">
            <TrendingUp
              size={13}
              className="text-ledger-accentInk"
              aria-hidden="true"
            />
            <span className="text-[11px] font-bold tracking-tight text-ledger-secondary">
              {lang === "bn" ? "দর" : "Rates"}
            </span>
          </div>

          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
            {rates.map((rate) => {
              const meta = WASTE_CATEGORY_META[rate.category];
              const locMeta = getCategoryMeta(rate.category, lang);
              return (
                <button
                  key={rate.category}
                  type="button"
                  onClick={() => {
                    void triggerHaptic("light");
                    setSheetOpen(true);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ledger-recessed/80 px-2 py-1 text-[11px] transition active:scale-[0.98]"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.swatchColor }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-ledger-ink">
                    {locMeta.short}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-ledger-accentInk">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              setSheetOpen(true);
            }}
            aria-label={t.welcome.liveRatesTitle}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-lg pl-1.5 pr-1 py-1 text-[11px] font-bold text-ledger-accentInk transition hover:bg-ledger-recessed active:scale-95"
          >
            <span>৳{t.common.perKg}</span>
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        </div>
      </section>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t.welcome.liveRatesTitle}
        subtitle={
          lang === "bn"
            ? "কেজি প্রতি নির্দেশক বাজার দর (৳)"
            : "Reference scrap prices in BDT per kg"
        }
      >
        <div className="grid grid-cols-2 gap-2.5">
          {rates.map((rate) => {
            const meta = WASTE_CATEGORY_META[rate.category];
            const locMeta = getCategoryMeta(rate.category, lang);
            return (
              <div
                key={rate.category}
                className="flex items-center gap-2.5 rounded-2xl border border-ledger-border bg-ledger-recessed/50 p-3"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${meta.swatchColor}18` }}
                >
                  <WasteCategoryGlyph category={rate.category} size={17} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-ledger-ink">
                    {locMeta.short}
                  </p>
                  <p className="font-mono text-xs font-extrabold tabular-nums text-ledger-accentInk">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                    {t.common.perKg}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </BottomSheet>
    </>
  );
}
