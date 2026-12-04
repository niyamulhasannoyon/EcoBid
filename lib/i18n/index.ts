import { en, type TranslationDictionary } from "./en";
import { bn } from "./bn";
import type { AppLocale } from "./types";
import type { PaymentMethod, WasteCategory } from "@/types/marketplace";

export type { AppLocale, TranslationDictionary };
export { en, bn };

export const DICTIONARIES: Record<AppLocale, TranslationDictionary> = {
  en,
  bn,
};

export function getDictionary(lang: AppLocale): TranslationDictionary {
  return DICTIONARIES[lang] ?? en;
}

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatNumber(
  value: number | string,
  lang: AppLocale,
  options?: Intl.NumberFormatOptions,
): string {
  if (typeof value === "number") {
    const formatted = Number.isFinite(value)
      ? value.toLocaleString("en-US", options)
      : "0";
    return lang === "bn" ? toBengaliDigits(formatted) : formatted;
  }
  return lang === "bn" ? toBengaliDigits(value) : value;
}

export function formatCurrency(
  amount: number,
  lang: AppLocale,
  options?: { decimals?: number },
): string {
  const decimals = options?.decimals ?? 0;
  const formatted = Number.isFinite(amount)
    ? amount.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : "0";
  return `৳${lang === "bn" ? toBengaliDigits(formatted) : formatted}`;
}

export function formatDate(
  dateInput: string | number | Date,
  lang: AppLocale,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  const localeTag = lang === "bn" ? "bn-BD" : "en-BD";
  return date.toLocaleDateString(
    localeTag,
    options ?? { day: "numeric", month: "short", year: "numeric" },
  );
}

export function formatDateTime(
  dateInput: string | number | Date,
  lang: AppLocale,
): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  const localeTag = lang === "bn" ? "bn-BD" : "en-BD";
  return date.toLocaleString(localeTag, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getCategoryMeta(category: WasteCategory, lang: AppLocale) {
  return getDictionary(lang).categories[category];
}

export function getStatusLabel(status: string, lang: AppLocale): string {
  const dict = getDictionary(lang);
  const key = status.toUpperCase() as keyof typeof dict.statuses;
  return dict.statuses[key] ?? status.replaceAll("_", " ");
}

export function getRoleLabel(role: string, lang: AppLocale): string {
  const dict = getDictionary(lang);
  const key = role.toUpperCase() as keyof typeof dict.roles;
  return dict.roles[key] ?? role;
}

export function getPaymentMethodLabel(
  method: PaymentMethod,
  lang: AppLocale,
): string {
  return getDictionary(lang).paymentMethods[method] ?? method;
}

export function getPickupWindowOptions(lang: AppLocale): Array<{
  value: string;
  label: string;
  shortLabel: string;
  title: string;
  time: string;
}> {
  const dict = getDictionary(lang);
  return [
    {
      value: "Morning (8 AM – 12 PM)",
      label: dict.pickupWindows.morning,
      shortLabel: dict.pickupWindowsCompact.morning,
      title: dict.pickupWindowButtons.morningTitle,
      time: dict.pickupWindowButtons.morningTime,
    },
    {
      value: "Afternoon (12 PM – 4 PM)",
      label: dict.pickupWindows.afternoon,
      shortLabel: dict.pickupWindowsCompact.afternoon,
      title: dict.pickupWindowButtons.afternoonTitle,
      time: dict.pickupWindowButtons.afternoonTime,
    },
    {
      value: "Evening (4 PM – 8 PM)",
      label: dict.pickupWindows.evening,
      shortLabel: dict.pickupWindowsCompact.evening,
      title: dict.pickupWindowButtons.eveningTitle,
      time: dict.pickupWindowButtons.eveningTime,
    },
    {
      value: "Flexible Today",
      label: dict.pickupWindows.flexible,
      shortLabel: dict.pickupWindowsCompact.flexible,
      title: dict.pickupWindowButtons.flexibleTitle,
      time: dict.pickupWindowButtons.flexibleTime,
    },
  ];
}

export function getPickupWindowLabel(value: string, lang: AppLocale): string {
  const match = getPickupWindowOptions(lang).find((o) => o.value === value);
  return match?.label ?? value;
}

export function getPickupWindowCompactLabel(
  value: string,
  lang: AppLocale,
): string {
  const match = getPickupWindowOptions(lang).find((o) => o.value === value);
  return match?.shortLabel ?? value;
}

export function getDisputeReasonOptions(lang: AppLocale): Array<{
  value: string;
  label: string;
}> {
  const dict = getDictionary(lang);
  return [
    { value: "Fake high bid", label: dict.disputeReasons.fakeBid },
    { value: "Weight mismatch", label: dict.disputeReasons.weightMismatch },
    {
      value: "Payment not received / incomplete",
      label: dict.disputeReasons.paymentMissing,
    },
    { value: "No-show or excessive delay", label: dict.disputeReasons.noShow },
    {
      value: "Material quality / sorting mismatch",
      label: dict.disputeReasons.qualityMismatch,
    },
    { value: "Other issue", label: dict.disputeReasons.other },
  ];
}
