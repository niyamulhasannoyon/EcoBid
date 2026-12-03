"use client";

import {
  BadgeCheck,
  Camera,
  Check,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/i18n/language-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { DISPUTE_REASONS, SERVICE_RADII_KM } from "@/lib/constants";
import { getCurrentLocation } from "@/lib/device";
import {
  getDisputeReasonOptions,
  getRoleLabel,
  getStatusLabel,
} from "@/lib/i18n";
import {
  captureCompressedPhotoFiles,
  isNativePlatform,
  openExternalUrl,
  triggerHaptic,
} from "@/lib/native";
import type { User } from "@/types/auth";

const STATUS_STYLE_MAP: Record<
  string,
  { dot: string; badge: string }
> = {
  OPEN: {
    dot: "bg-ledger-ink",
    badge: "border-ledger-border bg-ledger-recessed text-ledger-ink",
  },
  VERIFIED: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk",
  },
  ACCEPTED: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk",
  },
  COMPLETED: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk",
  },
  RESOLVED: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk",
  },
  HANDLED: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk",
  },
  PENDING: {
    dot: "bg-amber-500",
    badge: "border-ledger-ochre/25 bg-ledger-ochre/10 text-ledger-ochre",
  },
  BID_ACCEPTED: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk",
  },
  PICKUP_IN_PROGRESS: {
    dot: "bg-emerald-500",
    badge: "border-ledger-glassBorder bg-ledger-forest/15 text-ledger-accentInk",
  },
  REJECTED: {
    dot: "bg-ledger-crimson",
    badge: "border-ledger-crimson/25 bg-ledger-crimson/10 text-ledger-crimson",
  },
  CANCELLED: {
    dot: "bg-ledger-crimson",
    badge: "border-ledger-crimson/25 bg-ledger-crimson/10 text-ledger-crimson",
  },
  WITHDRAWN: {
    dot: "bg-ledger-muted",
    badge: "border-ledger-border bg-ledger-recessed text-ledger-muted",
  },
};

export function StatusBadge({ status }: { status: string }) {
  const { lang } = useLanguage();
  const styles = STATUS_STYLE_MAP[status] ?? {
    dot: "bg-ledger-muted",
    badge: "border-ledger-border bg-ledger-recessed text-ledger-secondary",
  };
  const label = getStatusLabel(status, lang);

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${styles.badge}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${styles.dot}`}
      />
      {label}
    </span>
  );
}

/**
 * Grouped handover pass showing the seller's 4-digit OTP,
 * verified buyer name, and direct Call button.
 */
export function OtpHandoverPassCard({
  postId,
  title,
  otp,
  buyerName,
  buyerVerified,
  buyerPhone,
  ratePerKg,
  eta,
  showDetailsLink = true,
}: {
  postId: string;
  title?: string;
  otp: string;
  buyerName: string;
  buyerVerified?: boolean;
  buyerPhone?: string | null;
  ratePerKg?: number | null;
  eta?: string | null;
  showDetailsLink?: boolean;
}) {
  const { lang, t } = useLanguage();
  return (
    <section
      aria-label={t.household.pickupOtpTitle}
      className="overflow-hidden rounded-3xl border border-ledger-glassBorder bg-ledger-surface shadow-soft"
    >
      <div className="bg-hero-gradient px-4 py-3 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              {lang === "bn" ? "হ্যান্ডওভার পাস" : "Handover Pass"}
            </p>
            {title ? (
              <h2 className="mt-0.5 truncate text-sm font-bold text-white">
                {title}
              </h2>
            ) : null}
            <div className="mt-0.5 flex items-center gap-1.5">
              <p className="truncate text-xs font-medium text-white/90">
                {buyerName}
              </p>
              {buyerVerified ? (
                <BadgeCheck
                  size={14}
                  aria-label="Verified"
                  className="shrink-0 text-emerald-300"
                />
              ) : null}
              {eta ? (
                <span className="text-[11px] text-white/75">· {eta}</span>
              ) : null}
            </div>
          </div>

          {typeof ratePerKg === "number" ? (
            <span className="shrink-0 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-white">
              ৳{ratePerKg}/kg
            </span>
          ) : null}
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-ledger-border bg-ledger-recessed/70 px-3.5 py-3">
          <div>
            <p className="text-xs font-bold text-ledger-ink">
              {t.household.pickupOtpTitle}
            </p>
            <p className="mt-0.5 text-[11px] text-ledger-secondary">
              {lang === "bn" ? "ওজন ও টাকা নেওয়ার পর দিন" : "Share after weighing"}
            </p>
          </div>
          <span className="font-mono text-[26px] font-extrabold leading-none tracking-[0.22em] tabular-nums text-ledger-accentInk">
            {otp}
          </span>
        </div>

        {buyerPhone || showDetailsLink ? (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            {buyerPhone ? (
              <a
                href={`tel:${buyerPhone}`}
                onClick={() => void triggerHaptic("light")}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-ledger-forest px-3 text-xs font-semibold text-ledger-forestInk shadow-ledger transition hover:bg-ledger-forestHover active:scale-[0.98] ${
                  showDetailsLink ? "" : "col-span-2"
                }`}
              >
                <Phone size={14} /> {t.household.callBuyer}
              </a>
            ) : null}
            {showDetailsLink ? (
              <Link
                href={`/dashboard/household/posts/${postId}`}
                onClick={() => void triggerHaptic("light")}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-2xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98] ${
                  buyerPhone ? "" : "col-span-2"
                }`}
              >
                {t.common.details} <ChevronRight size={14} />
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function RatingBottomSheet({
  open,
  postId,
  targetName,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  postId: string | null;
  targetName: string;
  onClose: () => void;
  onSubmitted: () => Promise<void> | void;
}) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postId) return;
    setBusy(true);
    setError("");
    try {
      const { response, result } = await apiFetch("/api/ratings", {
        method: "POST",
        body: JSON.stringify({ postId, score, comment }),
      });
      if (!response.ok || !result.success) {
        setError(result.error?.message ?? "Unable to submit rating.");
        return;
      }
      setComment("");
      setScore(5);
      showToast({ title: "Rating saved" });
      await onSubmitted();
      onClose();
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={lang === "bn" ? `${targetName}-কে রেটিং দিন` : `Rate ${targetName}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-ledger-secondary">
            {t.profile.ratingLabel}
          </p>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((value) => {
              const active = score >= value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScore(value)}
                  aria-label={`${value} stars`}
                  className={`flex min-h-[48px] items-center justify-center gap-1 rounded-xl border font-mono text-sm font-semibold tabular-nums transition-[transform,border-color,background-color,color] duration-150 active:scale-95 ${
                    active
                      ? "border-ledger-ink bg-ledger-recessed text-ledger-ink"
                      : "border-ledger-border bg-ledger-surface text-ledger-muted"
                  }`}
                >
                  <Star
                    size={15}
                    className={
                      active
                        ? "fill-ledger-ink text-ledger-ink"
                        : "text-ledger-muted"
                    }
                  />
                  {value}
                </button>
              );
            })}
          </div>
        </div>

        <TextareaField
          label={t.profile.ratingCommentLabel}
          placeholder={t.profile.ratingCommentPlaceholder}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-ledger-crimson/35 bg-ledger-surface px-3 py-2.5 text-xs font-medium text-ledger-crimson"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? (
            <>
              <LoaderCircle size={16} className="animate-spin" />{" "}
              {t.common.loading}
            </>
          ) : (
            t.profile.submitRating
          )}
        </Button>
      </form>
    </BottomSheet>
  );
}

export function DisputeBottomSheet({
  open,
  postId,
  postTitle,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  postId: string | null;
  postTitle: string;
  onClose: () => void;
  onSubmitted: () => Promise<void> | void;
}) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const disputeOptions = getDisputeReasonOptions(lang);
  const [reason, setReason] = useState(DISPUTE_REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postId) return;
    setBusy(true);
    setError("");
    try {
      const { response, result } = await apiFetch("/api/disputes", {
        method: "POST",
        body: JSON.stringify({ postId, reason, details }),
      });
      if (!response.ok || !result.success) {
        setError(result.error?.message ?? "Unable to submit report.");
        return;
      }
      setDetails("");
      showToast({
        title: "Report submitted",
        description: "Support will review this shortly.",
        tone: "ochre",
      });
      await onSubmitted();
      onClose();
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.profile.disputeSheetTitle}
      subtitle={postTitle}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <SelectField
          label={t.profile.disputeReasonLabel}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          {disputeOptions.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </SelectField>

        <TextareaField
          label={t.profile.disputeDetailsLabel}
          required
          placeholder={t.profile.disputeDetailsPlaceholder}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-ledger-crimson/35 bg-ledger-surface px-3 py-2.5 text-xs font-medium text-ledger-crimson"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="danger" disabled={busy} className="w-full">
          {busy ? (
            <>
              <LoaderCircle size={16} className="animate-spin" />{" "}
              {t.common.loading}
            </>
          ) : (
            t.profile.submitDispute
          )}
        </Button>
      </form>
    </BottomSheet>
  );
}

const GOOGLE_AVATAR_ERROR_MESSAGES: Record<string, string> = {
  google_access_denied: "Google sign-in was cancelled.",
  google_not_configured: "Google account sync is not configured on this server.",
  google_no_picture: "No profile photo was found on that Google account.",
  google_auth_required: "Please sign in again before syncing your Google photo.",
};

export function useProfileTabReturnEffect(onOpenProfileTab: () => void) {
  const { showToast } = useToast();
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const synced = params.get("avatar_synced");
    const error = params.get("error");
    if (tab !== "profile") return;

    onOpenProfileTab();
    if (synced === "1") {
      showToast({
        title: "Profile photo synced from Google",
        tone: "success",
      });
    } else if (error) {
      showToast({
        title:
          GOOGLE_AVATAR_ERROR_MESSAGES[error] ??
          "Could not import photo from Google.",
        tone: "danger",
      });
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, [onOpenProfileTab, showToast]);
}

export function ProfileTab({
  onRefresh,
  refreshing = false,
}: {
  onRefresh?: () => void;
  refreshing?: boolean;
} = {}) {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [area, setArea] = useState(user?.area ?? "");
  const [radius, setRadius] = useState<number>(
    user?.recyclerProfile?.serviceRadiusKm ?? 10,
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    typeof user?.lat === "number" && typeof user?.lng === "number"
      ? { lat: user.lat, lng: user.lng }
      : null,
  );
  const [gpsBusy, setGpsBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState<string | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setArea(user.area);
    setRadius(user.recyclerProfile?.serviceRadiusKm ?? 10);
    setCoords(
      typeof user.lat === "number" && typeof user.lng === "number"
        ? { lat: user.lat, lng: user.lng }
        : null,
    );
  }, [user]);

  if (!user) return null;

  const persistAvatarUrl = async (nextAvatarUrl: string | null) => {
    setAvatarBusy(true);
    setError("");
    setNotice("");
    try {
      const { response, result } = await apiFetch<{ user: User }>(
        "/api/profile",
        {
          method: "PATCH",
          body: JSON.stringify({ avatarUrl: nextAvatarUrl ?? "" }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        const message =
          result.error?.message ?? "Unable to update profile photo.";
        setError(message);
        showToast({ title: message, tone: "danger" });
        return;
      }
      setAvatarLoadError(null);
      setUser(result.data.user);
      setPhotoSheetOpen(false);
      void triggerHaptic("success");
      showToast({
        title: nextAvatarUrl
          ? "Profile photo updated"
          : "Profile photo removed",
        tone: "success",
      });
    } catch {
      const message = "Connection error while updating photo.";
      setError(message);
      showToast({ title: message, tone: "danger" });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleUploadPhoto = async (mode: "camera" | "gallery") => {
    setAvatarBusy(true);
    setError("");
    try {
      const captured = await captureCompressedPhotoFiles(mode, 640, 0.82);
      if (!captured) {
        setAvatarBusy(false);
        return;
      }
      const formData = new FormData();
      formData.append("file", captured.file);
      formData.append("thumb", captured.thumb);
      formData.append("purpose", "avatar");

      const { response, result } = await apiFetch<{
        url: string;
        thumbUrl: string;
      }>("/api/uploads/image", {
        method: "POST",
        body: formData,
      });

      if (!response.ok || !result.success || !result.data?.url) {
        const message = result.error?.message ?? "Photo upload failed.";
        setError(message);
        showToast({ title: message, tone: "danger" });
        setAvatarBusy(false);
        return;
      }

      await persistAvatarUrl(result.data.url);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not upload photo.";
      setError(message);
      showToast({ title: message, tone: "danger" });
      setAvatarBusy(false);
    }
  };

  const handleImportFromGoogle = () => {
    setGoogleBusy(true);
    setPhotoSheetOpen(false);
    const returnPath =
      typeof window !== "undefined"
        ? window.location.pathname
        : "/dashboard";
    if (isNativePlatform() && typeof window !== "undefined") {
      const base =
        process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "") ||
        window.location.origin;
      void openExternalUrl(
        `${base}/api/auth/google/avatar?platform=android&next=${encodeURIComponent(returnPath)}`,
      );
      setTimeout(() => setGoogleBusy(false), 1800);
      return;
    }
    if (typeof window !== "undefined") {
      window.location.href = `/api/auth/google/avatar?next=${encodeURIComponent(returnPath)}`;
    }
  };

  const handleCaptureGps = async () => {
    setGpsBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await getCurrentLocation();
      setCoords(next);
      setNotice(
        `GPS updated (${next.lat.toFixed(4)}, ${next.lng.toFixed(4)}). Save to apply.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read GPS.");
    } finally {
      setGpsBusy(false);
    }
  };

  const trimmedName = fullName.trim().replace(/\s+/g, " ");
  const trimmedArea = area.trim().replace(/\s+/g, " ");
  const hasProfileChanges =
    trimmedName !== user.fullName ||
    trimmedArea !== user.area ||
    (coords?.lat ?? null) !== (user.lat ?? null) ||
    (coords?.lng ?? null) !== (user.lng ?? null) ||
    (user.role === "RECYCLER" &&
      radius !== (user.recyclerProfile?.serviceRadiusKm ?? 10));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveBusy(true);
    setError("");
    setNotice("");
    try {
      const { response, result } = await apiFetch<{ user: User }>(
        "/api/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            fullName: trimmedName,
            area: trimmedArea,
            ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
            ...(user.role === "RECYCLER" ? { serviceRadiusKm: radius } : {}),
          }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        const fieldError =
          result.error?.fieldErrors?.fullName?.[0] ??
          result.error?.fieldErrors?.area?.[0];
        setError(fieldError ?? result.error?.message ?? "Unable to save profile.");
        return;
      }
      setUser(result.data.user);
      setNotice("Saved.");
      void triggerHaptic("success");
      showToast({ title: "Profile updated", tone: "success" });
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setSaveBusy(false);
    }
  };

  const handleLogout = async () => {
    setLogoutBusy(true);
    await logout();
    router.replace("/");
  };

  const initials = user.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const roleLabel = getRoleLabel(user.role, lang);

  const showAvatarImage = Boolean(
    user.avatarUrl && user.avatarUrl !== avatarLoadError,
  );

  return (
    <div className="space-y-4 pb-2">
      {/* Profile Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-soft">
        <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:text-left sm:gap-4">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic("light");
                setPhotoSheetOpen(true);
              }}
              disabled={avatarBusy || googleBusy}
              aria-label="Change profile photo"
              className="group relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-3xl border-2 border-ledger-border bg-hero-gradient text-xl font-extrabold text-white shadow-ledger transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              {showAvatarImage && user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  onError={() => setAvatarLoadError(user.avatarUrl ?? null)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initials || "EB"}</span>
              )}
              {(avatarBusy || googleBusy) && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/45">
                  <LoaderCircle size={22} className="animate-spin text-white" />
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                void triggerHaptic("light");
                setPhotoSheetOpen(true);
              }}
              disabled={avatarBusy || googleBusy}
              aria-label="Edit profile photo"
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-ledger-border bg-ledger-surface text-ledger-ink shadow-md transition hover:bg-ledger-recessed active:scale-95"
            >
              <Camera size={14} />
            </button>
          </div>

          <div className="mt-3 min-w-0 flex-1 sm:mt-0">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h2 className="truncate text-lg font-extrabold tracking-tight text-ledger-ink">
                {user.fullName}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-ledger-glassBorder bg-ledger-forest/10 px-2.5 py-0.5 text-[11px] font-bold text-ledger-accentInk">
                <ShieldCheck size={11} />
                {roleLabel}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ledger-secondary sm:justify-start">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Phone size={12} className="text-ledger-muted" />
                {user.phone}
              </span>
              <span className="inline-flex max-w-full items-center gap-1 truncate text-ledger-muted">
                <Mail size={12} className="shrink-0" />
                <span className="truncate">{user.email}</span>
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex items-center gap-1 rounded-full border border-ledger-border bg-ledger-recessed px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ledger-ink">
                <Star size={12} className="fill-amber-400 text-amber-500" />
                {user.ratingCount > 0 ? user.ratingAvg.toFixed(1) : "New"}
                <span className="text-ledger-muted">({user.ratingCount})</span>
              </span>

              <button
                type="button"
                onClick={() => {
                  void triggerHaptic("light");
                  setPhotoSheetOpen(true);
                }}
                disabled={avatarBusy || googleBusy}
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-ledger-border bg-ledger-surface px-3 py-1 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98]"
              >
                <ImagePlus size={13} className="text-ledger-accentInk" />
                {user.avatarUrl ? "Change photo" : "Add photo"}
              </button>
            </div>
          </div>
        </div>

        {user.recyclerProfile ? (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-ledger-border bg-ledger-recessed/65 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-ledger-ink">
                {user.recyclerProfile.businessName}
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ledger-muted">
                NID {user.recyclerProfile.nidNumber ?? "Submitted"}
              </p>
            </div>
            <StatusBadge status={user.recyclerProfile.verificationStatus} />
          </div>
        ) : null}
      </section>

      {/* Account & Pickup Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ledger-ink">
            {t.profile.accountInfo}
          </h3>
          {hasProfileChanges ? (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
              {lang === "bn" ? "সেভ করা হয়নি" : "Unsaved"}
            </span>
          ) : null}
        </div>

        <Field
          label={t.auth.fullName}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={t.auth.fullNamePlaceholder}
          maxLength={80}
        />

        <Field
          label={t.auth.area}
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder={t.auth.areaPlaceholder}
        />

        <Button
          variant="secondary"
          size="small"
          onClick={handleCaptureGps}
          disabled={gpsBusy}
          className="w-full"
        >
          {gpsBusy ? (
            <LoaderCircle size={15} className="animate-spin text-ledger-accentInk" />
          ) : (
            <LocateFixed size={15} className="text-ledger-accentInk" />
          )}
          {gpsBusy ? "Reading GPS..." : "Update GPS"}
        </Button>

        {coords ? (
          <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ledger-accentInk">
            <MapPin size={12} />
            {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </p>
        ) : null}

        {user.role === "RECYCLER" ? (
          <div className="pt-1">
            <p className="mb-2 text-xs font-semibold text-ledger-secondary">
              Service radius
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SERVICE_RADII_KM.map((km) => {
                const selected = radius === km;
                return (
                  <button
                    key={km}
                    type="button"
                    onClick={() => {
                      void triggerHaptic("light");
                      setRadius(km);
                    }}
                    className={`min-h-[44px] rounded-xl border font-mono text-xs tabular-nums transition active:scale-[0.98] ${
                      selected
                        ? "border-ledger-forest bg-ledger-forest font-semibold text-ledger-forestInk shadow-sm"
                        : "border-ledger-border bg-ledger-recessed text-ledger-secondary hover:text-ledger-ink"
                    }`}
                  >
                    {km} km
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {notice ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ledger-accentInk">
            <Check size={14} /> {notice}
          </p>
        ) : null}
        {error ? (
          <p className="text-xs font-medium text-ledger-crimson" role="alert">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={saveBusy || !hasProfileChanges}
          className="w-full"
        >
          {saveBusy ? (
            <>
              <LoaderCircle size={16} className="animate-spin" />{" "}
              {t.common.loading}
            </>
          ) : (
            t.profile.saveChanges
          )}
        </Button>
      </form>

      {/* Language Card */}
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 py-3 shadow-ledger">
        <span className="text-sm font-bold text-ledger-ink">
          {t.profile.languageLabel}
        </span>
        <LanguageToggle size="md" />
      </section>

      {/* Appearance Card */}
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 py-3 shadow-ledger">
        <span className="text-sm font-bold text-ledger-ink">
          {t.profile.themeLabel}
        </span>
        <div
          role="radiogroup"
          aria-label={t.profile.themeLabel}
          className="grid grid-cols-2 gap-1 rounded-xl bg-ledger-recessed p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={theme === "light"}
            onClick={() => {
              void triggerHaptic("light");
              setTheme("light");
            }}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              theme === "light"
                ? "bg-ledger-surface text-ledger-ink shadow-sm"
                : "text-ledger-muted hover:text-ledger-ink"
            }`}
          >
            <Sun size={14} /> {t.common.lightMode}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={theme === "dark"}
            onClick={() => {
              void triggerHaptic("light");
              setTheme("dark");
            }}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              theme === "dark"
                ? "bg-ledger-surface text-ledger-ink shadow-sm"
                : "text-ledger-muted hover:text-ledger-ink"
            }`}
          >
            <Moon size={14} /> {t.common.darkMode}
          </button>
        </div>
      </section>

      {/* Refresh Data (for desktop / non-touch users) */}
      {onRefresh ? (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 py-3 shadow-ledger">
          <span className="text-sm font-bold text-ledger-ink">
            {t.common.refresh}
          </span>
          <button
            type="button"
            onClick={() => {
              void triggerHaptic("light");
              onRefresh();
            }}
            disabled={refreshing}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-border/60 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin text-ledger-accentInk" : ""}
            />
            {refreshing ? t.common.loading : t.common.refresh}
          </button>
        </section>
      ) : null}

      {/* Sign out */}
      <div className="pt-1">
        <Button
          variant="danger"
          onClick={handleLogout}
          disabled={logoutBusy}
          className="w-full"
        >
          {logoutBusy ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <LogOut size={16} />
          )}
          {t.common.signOut}
        </Button>
      </div>

      {/* Profile Photo Picker BottomSheet */}
      <BottomSheet
        open={photoSheetOpen}
        onClose={() => !avatarBusy && setPhotoSheetOpen(false)}
        title="Profile photo"
      >
        <div className="space-y-2.5 pb-2">
          <button
            type="button"
            disabled={avatarBusy || googleBusy}
            onClick={() => void handleUploadPhoto("gallery")}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 text-left text-sm font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.99] disabled:opacity-60"
          >
            <ImagePlus size={18} className="shrink-0 text-ledger-accentInk" />
            <div className="min-w-0 flex-1">
              <p>Upload from device</p>
              <p className="text-[11px] font-normal text-ledger-muted">
                Choose a photo from your gallery or files
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={avatarBusy || googleBusy}
            onClick={() => void handleUploadPhoto("camera")}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 text-left text-sm font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.99] disabled:opacity-60"
          >
            <Camera size={18} className="shrink-0 text-ledger-accentInk" />
            <div className="min-w-0 flex-1">
              <p>Take a photo</p>
              <p className="text-[11px] font-normal text-ledger-muted">
                Use your camera to capture a new photo
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={avatarBusy || googleBusy}
            onClick={handleImportFromGoogle}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 text-left text-sm font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.99] disabled:opacity-60"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <div className="min-w-0 flex-1">
              <p>Import from Gmail</p>
              <p className="text-[11px] font-normal text-ledger-muted">
                Use your Google account profile picture
              </p>
            </div>
          </button>

          {user.avatarUrl ? (
            <button
              type="button"
              disabled={avatarBusy || googleBusy}
              onClick={() => void persistAvatarUrl(null)}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border border-ledger-crimson/25 bg-ledger-surface px-4 text-left text-sm font-semibold text-ledger-crimson transition hover:bg-ledger-crimson/5 active:scale-[0.99] disabled:opacity-60"
            >
              <Trash2 size={17} className="shrink-0" />
              <span>Remove current photo</span>
            </button>
          ) : null}
        </div>
      </BottomSheet>
    </div>
  );
}
