export interface RewardProgressBenefitInput {
  id?: string;
  title: string;
  pointsRequired: number;
  isActive?: boolean;
  stock?: number | null;
}

export interface NextRewardProgress {
  targetTitle: string;
  remainingPoints: number;
  progressPercent: number;
  isUnlocked: boolean;
}

export type BenefitCtaState = "REDEEM" | "LOCKED" | "SOLD_OUT";
export type StockBadgeMode = "LOW" | "HIDDEN";

export interface BenefitCardStateInput {
  userPoints: number;
  pointsRequired: number;
  stock: number | null;
}

export interface BenefitCardState {
  ctaState: BenefitCtaState;
  missingPoints: number;
  stockBadge: StockBadgeMode;
}

export const LOW_STOCK_THRESHOLD = 5;

function sanitizePoints(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

/**
 * Computes progress toward the next unlockable active, in-stock reward.
 * Returns `null` when no active in-stock benefits with positive point cost exist.
 */
export function computeNextRewardProgress(
  userPoints: number,
  benefits: ReadonlyArray<RewardProgressBenefitInput>,
): NextRewardProgress | null {
  const safeUserPoints = sanitizePoints(userPoints);

  const eligible = benefits
    .filter((benefit) => {
      const active = benefit.isActive !== false;
      const inStock = benefit.stock === undefined || benefit.stock === null || benefit.stock > 0;
      const validCost = Number.isFinite(benefit.pointsRequired) && benefit.pointsRequired > 0;
      return active && inStock && validCost;
    })
    .sort((a, b) => a.pointsRequired - b.pointsRequired);

  if (eligible.length === 0) {
    return null;
  }

  const nextTarget = eligible.find((benefit) => benefit.pointsRequired > safeUserPoints);

  if (!nextTarget) {
    const highestBenefit = eligible[eligible.length - 1];
    return {
      targetTitle: highestBenefit.title.trim(),
      remainingPoints: 0,
      progressPercent: 100,
      isUnlocked: true,
    };
  }

  const remainingPoints = Math.max(0, Math.ceil(nextTarget.pointsRequired - safeUserPoints));
  const rawPercent = Math.round((safeUserPoints / nextTarget.pointsRequired) * 100);
  const progressPercent = Math.min(100, Math.max(0, rawPercent));

  return {
    targetTitle: nextTarget.title.trim(),
    remainingPoints,
    progressPercent,
    isUnlocked: false,
  };
}

/**
 * Computes the CTA button state, missing points, and low-stock badge visibility
 * for a single benefit card.
 */
export function getBenefitCardState(
  input: BenefitCardStateInput,
): BenefitCardState {
  const safeUserPoints = sanitizePoints(input.userPoints);
  const safeRequired = sanitizePoints(input.pointsRequired);
  const hasNumericStock =
    input.stock !== null && input.stock !== undefined && Number.isFinite(input.stock);
  const isSoldOut = hasNumericStock && (input.stock as number) <= 0;
  const stockBadge: StockBadgeMode =
    hasNumericStock && (input.stock as number) > 0 && (input.stock as number) <= LOW_STOCK_THRESHOLD
      ? "LOW"
      : "HIDDEN";

  if (isSoldOut) {
    return {
      ctaState: "SOLD_OUT",
      missingPoints: 0,
      stockBadge,
    };
  }

  if (safeUserPoints >= safeRequired) {
    return {
      ctaState: "REDEEM",
      missingPoints: 0,
      stockBadge,
    };
  }

  return {
    ctaState: "LOCKED",
    missingPoints: Math.max(0, Math.ceil(safeRequired - safeUserPoints)),
    stockBadge,
  };
}

/**
 * Formats the top-right monetary BDT badge for a benefit card, returning `null`
 * if the title already starts with `৳` or if no positive value is present.
 */
export function formatDeduplicatedValue(
  title: string,
  monetaryValueBdt: number | null | undefined,
): string | null {
  if (
    monetaryValueBdt === null ||
    monetaryValueBdt === undefined ||
    !Number.isFinite(monetaryValueBdt) ||
    monetaryValueBdt <= 0
  ) {
    return null;
  }

  if (title.trim().startsWith("৳")) {
    return null;
  }

  return `৳${monetaryValueBdt}`;
}
