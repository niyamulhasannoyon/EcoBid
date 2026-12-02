"use client";

import {
  BadgeCheck,
  Check,
  ChevronRight,
  LoaderCircle,
  LocateFixed,
  LogOut,
  MapPin,
  Moon,
  Phone,
  Star,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { DISPUTE_REASONS, SERVICE_RADII_KM } from "@/lib/constants";
import { getCurrentLocation } from "@/lib/device";
import { triggerHaptic } from "@/lib/native";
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

const STATUS_LABEL_MAP: Record<string, string> = {
  OPEN: "Open",
  BID_ACCEPTED: "Accepted",
  PICKUP_IN_PROGRESS: "En route",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  VERIFIED: "Verified",
  RESOLVED: "Resolved",
  HANDLED: "Handled",
  HOUSEHOLD: "Household",
  RECYCLER: "Recycler",
  ADMIN: "Admin",
};

export function StatusBadge({ status }: { status: string }) {
  const styles = STATUS_STYLE_MAP[status] ?? {
    dot: "bg-ledger-muted",
    badge: "border-ledger-border bg-ledger-recessed text-ledger-secondary",
  };
  const label = STATUS_LABEL_MAP[status] ?? status;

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
  return (
    <section
      aria-label="Pickup code"
      className="overflow-hidden rounded-3xl border border-ledger-glassBorder bg-ledger-surface shadow-soft"
    >
      <div className="bg-hero-gradient px-4 py-3 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              Handover Pass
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
            <p className="text-xs font-bold text-ledger-ink">Pickup OTP</p>
            <p className="mt-0.5 text-[11px] text-ledger-secondary">
              Share after weighing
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
                <Phone size={14} /> Call buyer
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
                Details <ChevronRight size={14} />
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
      title={`Rate ${targetName}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-ledger-secondary">
            Rating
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
          label="Note (optional)"
          placeholder="On time, accurate scale..."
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
              <LoaderCircle size={16} className="animate-spin" /> Saving...
            </>
          ) : (
            "Submit rating"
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
  const { showToast } = useToast();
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
      title="Report issue"
      subtitle={postTitle}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <SelectField
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          {DISPUTE_REASONS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </SelectField>

        <TextareaField
          label="Details"
          required
          placeholder="Describe what happened..."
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
              <LoaderCircle size={16} className="animate-spin" /> Sending...
            </>
          ) : (
            "Submit report"
          )}
        </Button>
      </form>
    </BottomSheet>
  );
}

export function ProfileTab() {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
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
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  if (!user) return null;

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
            area,
            ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
            ...(user.role === "RECYCLER" ? { serviceRadiusKm: radius } : {}),
          }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        setError(result.error?.message ?? "Unable to save profile.");
        return;
      }
      setUser(result.data.user);
      setNotice("Saved.");
      showToast({ title: "Profile saved" });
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

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-hero-gradient font-bold text-white shadow-ledger">
              {initials || "EB"}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold tracking-tight text-ledger-ink">
                {user.fullName}
              </h2>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-ledger-secondary">
                {user.phone}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-ledger-muted">
                {user.email}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ledger-border bg-ledger-recessed px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ledger-ink">
            <Star size={12} className="fill-amber-400 text-amber-500" />
            {user.ratingCount > 0 ? user.ratingAvg.toFixed(1) : "New"}
            <span className="text-ledger-muted">({user.ratingCount})</span>
          </span>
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

      <section className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 py-3 shadow-ledger">
        <span className="text-sm font-bold text-ledger-ink">Appearance</span>
        <div
          role="radiogroup"
          aria-label="Color theme"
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
            <Sun size={14} /> Light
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
            <Moon size={14} /> Dark
          </button>
        </div>
      </section>

      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
      >
        <h3 className="text-sm font-bold text-ledger-ink">Pickup location</h3>

        <Field
          label="Area"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="e.g. Mirpur, Dhaka"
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

        <Button type="submit" disabled={saveBusy} className="w-full">
          {saveBusy ? (
            <>
              <LoaderCircle size={16} className="animate-spin" /> Saving...
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </form>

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
          Sign out
        </Button>
      </div>
    </div>
  );
}
