"use client";

import { Bookmark, MapPin, Search, Sparkles } from "lucide-react";
import { WASTE_CATEGORIES, WASTE_CATEGORY_META } from "@/lib/constants";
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

const SORT_OPTIONS: Array<{ value: FeedSort; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "nearby", label: "Nearby" },
  { value: "engaged", label: "Most engaged" },
  { value: "weight", label: "Heaviest" },
];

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
  return (
    <div className="space-y-3">
      <search>
        <div className="relative flex items-center">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 text-ledger-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search scrap, description, or area..."
            aria-label="Search community listings"
            className="min-h-[48px] w-full rounded-2xl border border-ledger-border bg-ledger-surface pl-10 pr-3.5 text-base text-ledger-ink shadow-ledger outline-none placeholder:text-ledger-muted focus:border-ledger-forest focus:ring-4 focus:ring-ledger-ringFocus"
          />
        </div>
      </search>

      {/* Category Chips */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
        <button
          type="button"
          onClick={() => {
            void triggerHaptic("light");
            onCategoryChange("ALL");
          }}
          className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-xs font-bold transition active:scale-[0.98] ${
            category === "ALL"
              ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
              : "border-ledger-border bg-ledger-surface text-ledger-secondary"
          }`}
        >
          All
        </button>
        {WASTE_CATEGORIES.map((cat) => {
          const meta = WASTE_CATEGORY_META[cat];
          const selected = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                void triggerHaptic("light");
                onCategoryChange(cat);
              }}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-[0.98] ${
                selected
                  ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
                  : "border-ledger-border bg-ledger-surface text-ledger-secondary"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: selected ? "#FFFFFF" : meta.swatchColor,
                }}
              />
              {meta.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Sort Segments */}
      <div
        role="tablist"
        aria-label="Sort community feed"
        className="grid grid-cols-4 gap-1 rounded-2xl border border-ledger-border bg-ledger-recessed p-1"
      >
        {SORT_OPTIONS.map((opt) => {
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
              className={`min-h-[38px] rounded-xl px-1.5 text-[11px] font-bold transition ${
                active
                  ? "bg-ledger-surface text-ledger-ink shadow-sm"
                  : "text-ledger-muted hover:text-ledger-ink"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Quick Filter Toggles */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4">
        <button
          type="button"
          aria-pressed={onlyOpen}
          onClick={() => {
            void triggerHaptic("light");
            onToggleOnlyOpen();
          }}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
            onlyOpen
              ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
              : "border-ledger-border bg-ledger-surface text-ledger-secondary"
          }`}
        >
          <Sparkles size={13} aria-hidden="true" />
          Only OPEN
        </button>

        {userArea ? (
          <button
            type="button"
            aria-pressed={myAreaOnly}
            onClick={() => {
              void triggerHaptic("light");
              onToggleMyArea();
            }}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
              myAreaOnly
                ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                : "border-ledger-border bg-ledger-surface text-ledger-secondary"
            }`}
          >
            <MapPin size={13} aria-hidden="true" />
            My area
          </button>
        ) : null}

        <button
          type="button"
          aria-pressed={savedOnly}
          onClick={() => {
            void triggerHaptic("light");
            onToggleSaved();
          }}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
            savedOnly
              ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
              : "border-ledger-border bg-ledger-surface text-ledger-secondary"
          }`}
        >
          <Bookmark size={13} aria-hidden="true" />
          Saved
        </button>
      </div>
    </div>
  );
}
