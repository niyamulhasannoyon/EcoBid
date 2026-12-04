"use client";

import {
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  Clock,
  LoaderCircle,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  DHAKA_AREA_PRESETS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/native";
import { SEARCH_SUGGESTION_PRESETS } from "@/lib/search";
import type { FeedSort, FeedStatusFilter } from "@/types/community";
import type { WasteCategory } from "@/types/marketplace";

const RECENT_SEARCHES_KEY = "revalue:recent-searches";
const MAX_RECENT_SEARCHES = 6;

function loadRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearches(items: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES)),
    );
  } catch {
    // ignore storage quota / privacy errors
  }
}

interface FeedFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit?: (value: string) => void;
  isSearching?: boolean;
  category: WasteCategory | "ALL";
  onCategoryChange: (value: WasteCategory | "ALL") => void;
  sort: FeedSort;
  onSortChange: (value: FeedSort) => void;
  selectedArea: string | null;
  onAreaChange: (area: string | null) => void;
  statusFilter: FeedStatusFilter;
  onStatusChange: (status: FeedStatusFilter) => void;
  savedOnly: boolean;
  onToggleSaved: () => void;
  userArea?: string;
  defaultStatus?: FeedStatusFilter;
}

export function FeedFilters({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  isSearching = false,
  category,
  onCategoryChange,
  sort,
  onSortChange,
  selectedArea,
  onAreaChange,
  statusFilter,
  onStatusChange,
  savedOnly,
  onToggleSaved,
  userArea,
  defaultStatus = "ALL",
}: FeedFiltersProps) {
  const { lang, t } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRecentSearches(loadRecentSearches());
  }, []);

  // Press "/" to quickly focus search when not typing in another field
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
      setDropdownOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Dismiss dropdown when clicking/tapping outside
  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [dropdownOpen]);

  const recordRecentSearch = (term: string) => {
    const trimmed = term.trim();
    if (trimmed.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        trimmed,
        ...prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      saveRecentSearches(next);
      return next;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      saveRecentSearches(next);
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    saveRecentSearches([]);
  };

  const normalizedInput = searchQuery.trim().toLowerCase();

  const matchingRecent = useMemo(() => {
    if (!normalizedInput) return recentSearches;
    return recentSearches.filter((item) =>
      item.toLowerCase().includes(normalizedInput),
    );
  }, [recentSearches, normalizedInput]);

  const matchingPresets = useMemo(() => {
    if (!normalizedInput) {
      return SEARCH_SUGGESTION_PRESETS.slice(0, 6);
    }
    return SEARCH_SUGGESTION_PRESETS.filter(
      (preset) =>
        preset.query.toLowerCase().includes(normalizedInput) ||
        preset.labelEn.toLowerCase().includes(normalizedInput) ||
        preset.labelBn.toLowerCase().includes(normalizedInput),
    ).slice(0, 6);
  }, [normalizedInput]);

  const selectableItems = useMemo(() => {
    const items: Array<{ value: string; type: "recent" | "preset" }> = [];
    for (const r of matchingRecent) {
      items.push({ value: r, type: "recent" });
    }
    for (const p of matchingPresets) {
      if (!matchingRecent.some((r) => r.toLowerCase() === p.query.toLowerCase())) {
        items.push({ value: lang === "bn" ? p.labelBn.split(",")[0]! : p.query, type: "preset" });
      }
    }
    return items;
  }, [matchingRecent, matchingPresets, lang]);

  const handleSelectSuggestion = (value: string) => {
    void triggerHaptic("light");
    recordRecentSearch(value);
    onSearchChange(value);
    onSearchSubmit?.(value);
    setDropdownOpen(false);
    setHighlightedIdx(-1);
    searchInputRef.current?.blur();
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      recordRecentSearch(trimmed);
    }
    onSearchSubmit?.(trimmed);
    setDropdownOpen(false);
    setHighlightedIdx(-1);
    searchInputRef.current?.blur();
  };

  const sortOptions: Array<{
    value: FeedSort;
    label: string;
    shortLabel: string;
  }> = [
    ...(searchQuery.trim().length > 0 || sort === "relevance"
      ? [
          {
            value: "relevance" as FeedSort,
            label: lang === "bn" ? "সেরা মিল" : "Best match",
            shortLabel: lang === "bn" ? "সেরা মিল" : "Best match",
          },
        ]
      : []),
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

  const statusOptions: Array<{ value: FeedStatusFilter; label: string }> = [
    { value: "ALL", label: t.community.filterAll },
    { value: "OPEN", label: t.community.filterOpen },
    { value: "SOLD", label: t.community.filterSold },
  ];

  const activeFilterCount =
    (statusFilter !== "ALL" ? 1 : 0) +
    (selectedArea ? 1 : 0) +
    (savedOnly ? 1 : 0);

  const currentSortLabel =
    sortOptions.find((opt) => opt.value === sort)?.shortLabel ?? t.recycler.sortNewest;

  const hasNonDefaultControls =
    statusFilter !== defaultStatus ||
    Boolean(selectedArea) ||
    savedOnly ||
    sort !== "newest";

  const handleReset = () => {
    void triggerHaptic("light");
    if (sort !== "newest") onSortChange("newest");
    if (statusFilter !== defaultStatus) onStatusChange(defaultStatus);
    if (selectedArea) onAreaChange(null);
    if (savedOnly) onToggleSaved();
  };

  const isMyAreaSelected = Boolean(
    userArea && selectedArea && selectedArea.toLowerCase() === userArea.toLowerCase(),
  );

  return (
    <>
      <div className="space-y-2">
        {/* Row 1: Search with Autocomplete + Compact Sort & Filter triggers */}
        <div className="flex items-center gap-1.5">
          <div ref={searchContainerRef} className="relative min-w-0 flex-1">
            <form onSubmit={handleSubmitForm} role="search">
              <div className="relative flex items-center">
                {isSearching ? (
                  <LoaderCircle
                    size={15}
                    className="pointer-events-none absolute left-3 animate-spin text-ledger-accentInk"
                    aria-hidden="true"
                  />
                ) : (
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 text-ledger-muted"
                    aria-hidden="true"
                  />
                )}
                <input
                  ref={searchInputRef}
                  type="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onFocus={() => {
                    setDropdownOpen(true);
                    setHighlightedIdx(-1);
                  }}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setDropdownOpen(true);
                    setHighlightedIdx(-1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setDropdownOpen(false);
                      searchInputRef.current?.blur();
                      return;
                    }
                    if (!dropdownOpen || selectableItems.length === 0) return;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setHighlightedIdx((prev) =>
                        prev + 1 >= selectableItems.length ? 0 : prev + 1,
                      );
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setHighlightedIdx((prev) =>
                        prev - 1 < 0 ? selectableItems.length - 1 : prev - 1,
                      );
                    } else if (e.key === "Enter" && highlightedIdx >= 0) {
                      const chosen = selectableItems[highlightedIdx];
                      if (chosen) {
                        e.preventDefault();
                        handleSelectSuggestion(chosen.value);
                      }
                    }
                  }}
                  placeholder={t.recycler.searchPlaceholder}
                  aria-label={t.common.search}
                  role="combobox"
                  aria-expanded={dropdownOpen}
                  aria-controls="feed-search-suggestions"
                  aria-autocomplete="list"
                  className="h-[40px] w-full rounded-xl border border-ledger-border bg-ledger-surface pl-9 pr-8 text-sm text-ledger-ink shadow-ledger outline-none placeholder:text-ledger-muted focus:border-ledger-forest focus:ring-4 focus:ring-ledger-ringFocus"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      void triggerHaptic("light");
                      onSearchChange("");
                      onSearchSubmit?.("");
                      searchInputRef.current?.focus();
                    }}
                    aria-label={lang === "bn" ? "খোঁজা মুছুন" : "Clear search"}
                    className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-full text-ledger-muted hover:bg-ledger-recessed hover:text-ledger-ink"
                  >
                    <X size={13} />
                  </button>
                ) : null}
              </div>
            </form>

            {/* Autocomplete & Recent Searches Popover */}
            {dropdownOpen && (matchingRecent.length > 0 || matchingPresets.length > 0) ? (
              <div
                id="feed-search-suggestions"
                role="listbox"
                aria-label={lang === "bn" ? "সার্চ সাজেশন" : "Search suggestions"}
                className="absolute left-0 right-0 top-[44px] z-30 overflow-hidden rounded-2xl border border-ledger-border bg-ledger-surface shadow-elevated"
              >
                {matchingRecent.length > 0 ? (
                  <div className="border-b border-ledger-border/70 px-3 py-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ledger-muted">
                        {lang === "bn" ? "সাম্প্রতিক খোঁজা" : "Recent searches"}
                      </span>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="text-[11px] font-semibold text-ledger-accentInk hover:underline"
                      >
                        {lang === "bn" ? "সব মুছুন" : "Clear"}
                      </button>
                    </div>
                    <div className="space-y-0.5">
                      {matchingRecent.map((term, idx) => (
                        <div
                          key={term}
                          className={`flex items-center justify-between rounded-xl px-2 py-1.5 transition ${
                            highlightedIdx === idx
                              ? "bg-ledger-forest/12"
                              : "hover:bg-ledger-recessed"
                          }`}
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={highlightedIdx === idx}
                            onClick={() => handleSelectSuggestion(term)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-ledger-ink"
                          >
                            <Clock size={13} className="shrink-0 text-ledger-muted" />
                            <span className="truncate">{term}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeRecentSearch(term);
                            }}
                            aria-label={`Remove ${term}`}
                            className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ledger-muted hover:bg-ledger-surface hover:text-ledger-ink"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {matchingPresets.length > 0 ? (
                  <div className="px-3 py-2.5">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ledger-muted">
                      {lang === "bn"
                        ? "জনপ্রিয় উপকরণ ও এলাকা"
                        : "Popular materials & areas"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {matchingPresets.map((preset) => {
                        const label = lang === "bn" ? preset.labelBn : preset.labelEn;
                        const queryToUse =
                          lang === "bn"
                            ? preset.labelBn.split(",")[0]!
                            : preset.query;
                        const swatch = preset.category
                          ? WASTE_CATEGORY_META[preset.category].swatchColor
                          : undefined;
                        return (
                          <button
                            key={`${preset.kind}-${preset.query}`}
                            type="button"
                            onClick={() => handleSelectSuggestion(queryToUse)}
                            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-ledger-border bg-ledger-recessed/70 px-2.5 py-1 text-xs font-semibold text-ledger-ink transition hover:border-ledger-forest/40 hover:bg-ledger-forest/10 active:scale-[0.98]"
                          >
                            {swatch ? (
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: swatch }}
                              />
                            ) : (
                              <MapPin
                                size={11}
                                className="text-ledger-accentInk"
                                aria-hidden="true"
                              />
                            )}
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              setDropdownOpen(false);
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
              setDropdownOpen(false);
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
            aria-pressed={statusFilter === "OPEN"}
            onClick={() => {
              void triggerHaptic("light");
              onStatusChange(statusFilter === "OPEN" ? "ALL" : "OPEN");
            }}
            className={`inline-flex h-[32px] shrink-0 items-center gap-1 rounded-full border px-3 text-[11px] font-bold transition active:scale-[0.98] ${
              statusFilter === "OPEN"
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
              {lang === "bn" ? "পোস্টের অবস্থা" : "Listing status"}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {statusOptions.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      void triggerHaptic("light");
                      onStatusChange(opt.value);
                    }}
                    className={`min-h-[40px] rounded-xl border px-2 text-xs font-bold transition active:scale-[0.98] ${
                      active
                        ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                        : "border-ledger-border bg-ledger-surface text-ledger-secondary"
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
              {lang === "bn" ? "এলাকা" : "Area"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={!selectedArea}
                onClick={() => {
                  void triggerHaptic("light");
                  onAreaChange(null);
                }}
                className={`inline-flex min-h-[36px] items-center rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                  !selectedArea
                    ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                    : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                }`}
              >
                {lang === "bn" ? "সব এলাকা" : "All Dhaka"}
              </button>

              {userArea ? (
                <button
                  type="button"
                  aria-pressed={isMyAreaSelected}
                  onClick={() => {
                    void triggerHaptic("light");
                    onAreaChange(isMyAreaSelected ? null : userArea);
                  }}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                    isMyAreaSelected
                      ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                      : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                  }`}
                >
                  <MapPin size={12} aria-hidden="true" />
                  {userArea}
                </button>
              ) : null}

              {DHAKA_AREA_PRESETS.slice(0, 8).map((presetArea) => {
                const shortArea = presetArea.split(",")[0] ?? presetArea;
                if (userArea && userArea.toLowerCase().includes(shortArea.toLowerCase())) {
                  return null;
                }
                const active =
                  selectedArea?.toLowerCase() === shortArea.toLowerCase();
                return (
                  <button
                    key={presetArea}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      void triggerHaptic("light");
                      onAreaChange(active ? null : shortArea);
                    }}
                    className={`inline-flex min-h-[36px] items-center rounded-xl border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                      active
                        ? "border-ledger-forest bg-ledger-forest/12 text-ledger-accentInk"
                        : "border-ledger-border bg-ledger-surface text-ledger-secondary"
                    }`}
                  >
                    {shortArea}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ledger-muted">
              {lang === "bn" ? "দ্রুত ফিল্টার" : "Quick filters"}
            </p>
            <div className="flex flex-wrap gap-2">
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
                {t.community.saved}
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
                {lang === "bn" ? "রিসেট" : "Reset"}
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
