export const CATEGORY_ORDER = [
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
] as const;

export type WasteCategoryKey = (typeof CATEGORY_ORDER)[number];

export const CANONICAL_AUDIT_TARGET_TYPES = [
  "USER",
  "POST",
  "COMMENT",
  "LIKE",
  "REPORT",
  "COLLECTOR",
  "HUB",
  "BULK_SALE",
  "REWARD_BENEFIT",
  "REWARD_REDEMPTION",
  "REWARD_CONFIG",
  "DISPUTE",
] as const;

const TARGET_TYPE_ALIASES: Record<string, readonly string[]> = {
  HUB: ["HUB", "Hub"],
  BULK_SALE: ["BULK_SALE", "BulkSaleBatch", "BULKSALEBATCH", "BULKSALE"],
  REWARD_BENEFIT: ["REWARD_BENEFIT", "RewardBenefit", "REWARDBENEFIT"],
  REWARD_REDEMPTION: [
    "REWARD_REDEMPTION",
    "RewardRedemption",
    "REWARDREDEMPTION",
  ],
  REWARD_CONFIG: ["REWARD_CONFIG", "RewardConfig", "REWARDCONFIG"],
};

const ALIAS_TO_CANONICAL: Record<string, string> = Object.entries(
  TARGET_TYPE_ALIASES,
).reduce<Record<string, string>>((acc, [canonical, aliases]) => {
  for (const alias of aliases) {
    acc[alias.toUpperCase()] = canonical;
  }
  return acc;
}, {});

/**
 * Normalizes a raw `targetType` query parameter into a canonical uppercase token.
 * Returns `null` when the input is null, empty, whitespace-only, or `"ALL"`.
 */
export function normalizeAuditTargetType(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  if (upper === "ALL") return null;

  return ALIAS_TO_CANONICAL[upper] ?? upper;
}

/**
 * Returns all known DB string variants (canonical + legacy) for a normalized `targetType`
 * so queries match both historical and newly standardized audit log rows.
 */
export function getAuditTargetTypeAliases(
  normalizedTargetType: string,
): string[] {
  const aliases = TARGET_TYPE_ALIASES[normalizedTargetType];
  if (!aliases) return [normalizedTargetType];
  return [...aliases];
}

export interface PostCategoryAggregateInput {
  category: string;
  _count: { _all: number | bigint };
}

export interface CollectionCategoryAggregateInput {
  category: string;
  completedCount: number | bigint | string | null;
  totalWeightKg: number | bigint | string | null;
  totalAmountBdt: number | bigint | string | null;
}

export interface HubInventoryCategoryAggregateInput {
  category: string;
  _sum: {
    availableWeightKg: number | bigint | null;
  };
}

export interface CategoryBreakdownItem {
  category: WasteCategoryKey;
  postCount: number;
  completedCount: number;
  totalWeightKg: number;
  totalAmountBdt: number;
  hubAvailableKg: number;
}

function toSafeNumber(value: number | bigint | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const num = typeof value === "bigint" ? Number(value) : Number(value);
  return Number.isFinite(num) ? num : 0;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Builds the ordered 5-category breakdown from pre-aggregated post, collection,
 * and hub inventory rows. Safely converts BigInt/nullable SQL values and
 * guarantees zero-filled defaults for every category in `CATEGORY_ORDER`.
 */
export function buildCategoryStatsFromAggregates(params: {
  postsByCategory: readonly PostCategoryAggregateInput[];
  collectionsByCategory: readonly CollectionCategoryAggregateInput[];
  hubInventoryByCategory: readonly HubInventoryCategoryAggregateInput[];
}): CategoryBreakdownItem[] {
  const map = new Map<string, CategoryBreakdownItem>();

  for (const cat of CATEGORY_ORDER) {
    map.set(cat, {
      category: cat,
      postCount: 0,
      completedCount: 0,
      totalWeightKg: 0,
      totalAmountBdt: 0,
      hubAvailableKg: 0,
    });
  }

  for (const row of params.postsByCategory) {
    const entry = map.get(row.category);
    if (entry) {
      entry.postCount = toSafeNumber(row._count._all);
    }
  }

  for (const row of params.collectionsByCategory) {
    const entry = map.get(row.category);
    if (entry) {
      entry.completedCount = toSafeNumber(row.completedCount);
      entry.totalWeightKg = roundOneDecimal(toSafeNumber(row.totalWeightKg));
      entry.totalAmountBdt = Math.round(toSafeNumber(row.totalAmountBdt));
    }
  }

  for (const row of params.hubInventoryByCategory) {
    const entry = map.get(row.category);
    if (entry) {
      entry.hubAvailableKg = roundOneDecimal(
        toSafeNumber(row._sum.availableWeightKg),
      );
    }
  }

  return Array.from(map.values());
}
