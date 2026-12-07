import { optimizeImageUrl } from "./mobile-perf";

export interface CommunityCardViewInput {
  title: string;
  description: string;
  categoryLabel: string;
  estimatedWeightKg: number;
  weightUnitLabel?: string;
  photos: readonly string[];
  area: string;
  createdAt: string | Date;
  ratingAvg: number;
  ratingCount: number;
  locale?: "en" | "bn";
  nowMs?: number;
}

export interface CommunityCardViewModel {
  title: string;
  description: string | null;
  showDescription: boolean;
  metaLabel: string;
  areaTimeLabel: string;
  ratingLabel: string;
  primaryPhoto: string | null;
  extraPhotoCount: number;
  extraPhotoBadge: string | null;
  hasPhoto: boolean;
}

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;

export function formatCardNumber(value: number, locale: "en" | "bn" = "en"): string {
  const formatted = Number.isInteger(value) ? String(value) : String(value);
  if (locale !== "bn") return formatted;
  return formatted.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/**
 * Formats a compact single-token relative timestamp (e.g., "now", "5m", "2h", "3d")
 * so the header `Area · time` stays on one line on narrow 360px viewports.
 */
export function formatCompactRelativeTime(
  input: string | Date,
  locale: "en" | "bn" = "en",
  nowMs = Date.now(),
): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const timestamp = date.getTime();
  if (Number.isNaN(timestamp)) {
    return locale === "bn" ? "এখন" : "now";
  }

  const diffSeconds = Math.max(0, Math.round((nowMs - timestamp) / 1000));
  if (diffSeconds < 60) {
    return locale === "bn" ? "এখন" : "now";
  }
  const minutes = Math.round(diffSeconds / 60);
  if (minutes < 60) {
    return locale === "bn" ? `${formatCardNumber(minutes, "bn")}মি` : `${minutes}m`;
  }
  const hours = Math.round(diffSeconds / 3600);
  if (hours < 24) {
    return locale === "bn" ? `${formatCardNumber(hours, "bn")}ঘ` : `${hours}h`;
  }
  const days = Math.round(diffSeconds / 86_400);
  if (days < 30) {
    return locale === "bn" ? `${formatCardNumber(days, "bn")}দি` : `${days}d`;
  }
  const months = Math.round(days / 30);
  if (months < 12) {
    return locale === "bn" ? `${formatCardNumber(months, "bn")}মা` : `${months}mo`;
  }
  const years = Math.round(days / 365);
  return locale === "bn" ? `${formatCardNumber(years, "bn")}ব` : `${years}y`;
}

/**
 * Normalizes whitespace and casing for duplicate title/description comparison.
 */
function normalizeForComparison(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Pure view-model builder for the compact CommunityPostCard.
 * Handles duplicate-description suppression, relative-time/meta formatting,
 * and extra-photo badge calculation.
 */
export function buildCommunityCardView(
  input: CommunityCardViewInput,
): CommunityCardViewModel {
  const locale = input.locale ?? "en";
  const cleanTitle = input.title.trim();
  const cleanDesc = input.description.trim();

  const isDuplicate =
    cleanDesc.length === 0 ||
    normalizeForComparison(cleanDesc) === normalizeForComparison(cleanTitle);

  const description = isDuplicate ? null : cleanDesc;
  const weightUnit = input.weightUnitLabel ?? (locale === "bn" ? "কেজি" : "kg");
  const weightText = formatCardNumber(input.estimatedWeightKg, locale);
  const metaLabel = `${input.categoryLabel.trim()} · ${weightText} ${weightUnit}`;

  const relTime = formatCompactRelativeTime(input.createdAt, locale, input.nowMs);
  const cleanArea = input.area.trim();
  const areaTimeLabel = cleanArea ? `${cleanArea} · ${relTime}` : relTime;

  const ratingLabel =
    input.ratingCount > 0
      ? formatCardNumber(Number(input.ratingAvg.toFixed(1)), locale)
      : locale === "bn"
        ? "নতুন"
        : "New";

  const validPhotos = input.photos
    .map((p) => optimizeImageUrl(p, { width: 320 }))
    .filter((p): p is string => p !== null);

  const primaryPhoto = validPhotos[0] ?? null;
  const extraPhotoCount = Math.max(0, validPhotos.length - 1);
  const extraPhotoBadge =
    extraPhotoCount > 0
      ? `+${formatCardNumber(extraPhotoCount, locale)}`
      : null;

  return {
    title: cleanTitle,
    description,
    showDescription: description !== null,
    metaLabel,
    areaTimeLabel,
    ratingLabel,
    primaryPhoto,
    extraPhotoCount,
    extraPhotoBadge,
    hasPhoto: primaryPhoto !== null,
  };
}
