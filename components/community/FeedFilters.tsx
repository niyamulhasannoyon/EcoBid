"use client";

import {
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { WASTE_CATEGORIES, WASTE_CATEGORY_META } from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import type { FeedSort } from "@/types/community";
import type { WasteCategory } from "@/types/marketplace";

interface FeedFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  category: WasteCategory | "ALL";
  onCategoryChange: (value: WasteCategory | "ALL") => void;
  sort: FeedSort;
  onSortChange: (value: FeedSort) => void;
  myAreaOnly: boolean;
  onToggleMyArea: () => void;
  onlyOpen: boolean;
  onToggleOnlyOpen: () => void;
  savedOnly: boolean;
  onToggleSaved: () => void;
  userArea?: string;
}

export function FeedFilters({
  searchQuery,
  onSearchChange,
  category,
  onCategoryChange,
  sort,
  onSortChange,
  myAreaOnly,
  onToggleMyArea,
  onlyOpen,
  onToggleOnlyOpen,
  savedOnly,
  onToggleSaved,
  userArea,
}: FeedFiltersProps) {
  const { lang, t } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);

  const sortOptions: Array<{
    value: FeedSort;
    label: string;
    shortLabel: string;
  }> = [
    { value: "newest", label: t.recycler.sortNewest, shortLabel: t.recycler.sortNewest },
    {
      value: "nearby",
      label: t.recycler.sortNearest,
      shortLabel: lang === "bn" ? "কাছে" : t.recycler.sortNearest,
    },
    {
      value: "engaged",
      label: lang === "bn" ? "সর্বাধিক সক্রিয়" : "Most engaged",
      shortLabel: lang === "bn" ? "সক্রিয়" : "Engaged",
    },
    { value: "weight", label: t.recycler.sortHeaviest, shortLabel: t.recycler.sortHeaviest },
  ];

  const activeFilterCount =
    (onlyOpen ? 1 : 0) +
    (myAreaOnly && userArea ? 1 : 0) +
    (savedOnly ? 1 : 0);

  const currentSortLabel =
    sortOptions.find((opt) => opt.value === sort)?.shortLabel ?? t.recycler.sortNewest;

  const hasNonDefaultControls = activeFilterCount > 0 || sort !== "newest";

  const handleReset = () => {
    void triggerHaptic("light");
    if (sort !== "newest") onSortChange("newest");
    if (onlyOpen) onToggleOnlyOpen();
    if (myAreaOnly) onToggleMyArea();
    if (savedOnly) onToggleSaved();
  };

  return (
    <>
      <div className="space-y-2">
        {/* Row 1: Search + Compact Sort & Filter triggers */}
        <div className="flex items-center gap-1.5">
          <search className="min-w-0 flex-1">
            <div className="relative flex items-center">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 text-ledger-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.recycler.searchPlaceholder}
                aria-label={t.common.search}
                className="h-[40px] w-full rounded-xl border border-ledger-border bg-ledger-surface pl-9 pr-8 text-sm text-ledger-ink shadow-ledger outline-none placeholder:text-ledger-muted focus:border-ledger-forest focus:ring-4 focus:ring-ledger-ringFocus"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-full text-ledger-muted hover:bg-ledger-recessed hover:text-ledger-ink"
                >
                  <X size={13} />
                </button>
              ) : null}
            </div>
          </search>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              setSheetOpen(true);
            }}
            aria-label={`Sort by ${currentSortLabel}`}
            className="inline-flex h-[40px] shrink-0 items-center gap-1 rounded-xl border border-ledger-border bg-ledger-surface px-2.5 text-xs font-bold text-ledger-ink shadow-ledger transition hover:border-ledger-forest/30 active:scale-[0.98]"
          >
            <ArrowUpDown
              size={13}
              className="text-ledger-accentInk"
              aria-hidden="true"
            />
            <span>{currentSortLabel}</span>
            <ChevronDown
              size={12}
              className="text-ledger-muted"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              setSheetOpen(true);
            }}
            aria-label={
              activeFilterCount > 0
                ? `Filters (${activeFilterCount} active)`
                : "Filters"
            }
            className={`relative inline-flex h-[40px] shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-bold shadow-ledger transition active:scale-[0.98] ${
              activeFilterCount > 0
                ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                : "border-ledger-border bg-ledger-surface text-ledger-secondary hover:border-ledger-forest/30 hover:text-ledger-ink"
            }`}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            {activeFilterCount > 0 ? (
              <span className="font-mono text-[11px] font-extrabold tabular-nums">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
        </div>

        {/* Row 2: 1-tap Quick & Category Pills */}
        <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5">
          <button
            type="button"
            aria-pressed={onlyOpen}
            onClick={() => {
              void triggerHaptic("light");
              onToggleOnlyOpen();
            }}
            className={`inline-flex h-[32px] shrink-0 items-center gap-1 rounded-full border px-3 text-[11px] font-bold transition active:scale-[0.98] ${
              onlyOpen
                ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                : "border-ledger-border bg-ledger-surface text-ledger-secondary"
            }`}
          >
            <Sparkles size={11} aria-hidden="true" />
            {t.common.open}
          </button>

          <button
            type="button"
            aria-pressed={sort === "nearby"}
            onClick={() => {
              void triggerHaptic("light");
              onSortChange(sort === "nearby" ? "newest" : "nearby");
            }}
            className={`inline-flex h-[32px] shrink-0 items-center gap-1 rounded-full border px-3 text-[11px] font-bold transition active:scale-[0.98] ${
              sort === "nearby"
                ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                : "border-ledger-border bg-ledger-surface text-ledger-secondary"
            }`}
          >
            <MapPin size={11} aria-hidden="true" />
            {t.nav.nearby}
          </button>

          <span className="mx-0.5 h-4 w-px shrink-0 bg-ledger-border" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              onCategoryChange("ALL");
            }}
            className={`h-[32px] shrink-0 rounded-full border px-3 text-[11px] font-bold transition active:scale-[0.98] ${
              category === "ALL"
                ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
                : "border-ledger-border bg-ledger-surface text-ledger-secondary"
            }`}
          >
            {t.common.all}
          </button>
          {WASTE_CATEGORIES.map((cat) => {
            const meta = WASTE_CATEGORY_META[cat];
            const locMeta = getCategoryMeta(cat, lang);
            const selected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  onCategoryChange(cat);
                }}
                className={`inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition active:scale-[0.98] ${
                  selected
                    ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
                    : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: selected ? "#FFFFFF" : meta.swatchColor,
                  }}
                />
                {locMeta.short}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Sort & Filter BottomSheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t.common.filter}
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ledger-muted">
              {lang === "bn" ? "সাজান" : "Sort by"}
            </p>
            <div
              role="tablist"
              aria-label="Sort community feed"
              className="grid grid-cols-2 gap-2"
            >
              {sortOptions.map((opt) => {
                const active = sort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      void triggerHaptic("light");
                      onSortChange(opt.value);
                    }}
                    className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold transition active:scale-[0.98] ${
                      active
                        ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
                        : "border-ledger-border bg-ledger-recessed/50 text-ledger-secondary hover:text-ledger-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ledger-muted">
              Quick filters
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={onlyOpen}
                onClick={() => {
                  void triggerHaptic("light");
                  onToggleOnlyOpen();
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition active:scale-[0.98] ${
                  onlyOpen
                    ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                    : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                }`}
              >
                <Sparkles size={14} aria-hidden="true" />
                Open only
              </button>

              {userArea ? (
                <button
                  type="button"
                  aria-pressed={myAreaOnly}
                  onClick={() => {
                    void triggerHaptic("light");
                    onToggleMyArea();
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition active:scale-[0.98] ${
                    myAreaOnly
                      ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                      : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                  }`}
                >
                  <MapPin size={14} aria-hidden="true" />
                  {userArea}
                </button>
              ) : null}

              <button
                type="button"
                aria-pressed={savedOnly}
                onClick={() => {
                  void triggerHaptic("light");
                  onToggleSaved();
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition active:scale-[0.98] ${
                  savedOnly
                    ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                    : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                }`}
              >
                <Bookmark size={14} aria-hidden="true" />
                Saved
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {hasNonDefaultControls ? (
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] flex-1 rounded-xl border border-ledger-border bg-ledger-surface text-xs font-bold text-ledger-secondary transition hover:text-ledger-ink active:scale-[0.98]"
              >
                Reset
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="min-h-[44px] flex-[2] rounded-xl bg-ledger-forest text-xs font-bold text-ledger-forestInk shadow-sm transition active:scale-[0.98]"
            >
              {t.common.done}
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
