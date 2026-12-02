"use client";

import {
  BadgeCheck,
  Check,
  ChevronRight,
  KeyRound,
  LoaderCircle,
  LocateFixed,
  LogOut,
  MapPin,
  Moon,
  Phone,
  ShieldAlert,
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
import { Card } from "@/components/ui/card";
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { DISPUTE_REASONS, SERVICE_RADII_KM } from "@/lib/constants";
import { getCurrentLocation } from "@/lib/device";
import type { User } from "@/types/auth";

const STATUS_STYLE_MAP: Record<string, string> = {
  OPEN: "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-forest",
  VERIFIED: "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-forest",
  ACCEPTED: "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-forest",
  COMPLETED: "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-forest",
  RESOLVED: "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-forest",
  HANDLED: "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-forest",
  PENDING: "border-ledger-ochre/35 bg-ledger-ochre/10 text-ledger-ochre",
  BID_ACCEPTED: "border-ledger-ochre/35 bg-ledger-ochre/10 text-ledger-ochre",
  PICKUP_IN_PROGRESS:
    "border-ledger-ochre/35 bg-ledger-ochre/10 text-ledger-ochre",
  REJECTED: "border-ledger-crimson/35 bg-ledger-crimson/10 text-ledger-crimson",
  CANCELLED:
    "border-ledger-crimson/35 bg-ledger-crimson/10 text-ledger-crimson",
  WITHDRAWN: "border-ledger-border bg-ledger-recessed text-ledger-muted",
};

const STATUS_LABEL_MAP: Record<string, string> = {
  OPEN: "Open",
  BID_ACCEPTED: "Bid Accepted",
  PICKUP_IN_PROGRESS: "En Route",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  VERIFIED: "Verified",
  RESOLVED: "Resolved",
  HANDLED: "Handled",
};

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_STYLE_MAP[status] ??
    "border-ledger-border bg-ledger-recessed text-ledger-secondary";
  const label = STATUS_LABEL_MAP[status] ?? status;
  const isLive = status === "OPEN" || status === "PICKUP_IN_PROGRESS";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${style}`}
    >
      {isLive ? (
        <span
          aria-hidden="true"
          className="eco-dot-pulse h-1.5 w-1.5 rounded-full bg-current"
        />
      ) : null}
      {label}
    </span>
  );
}

/**
 * Physical courier/bank receipt styled handover pass showing the seller's 4-digit OTP,
 * verified buyer seal, and direct Call Buyer button.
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
    <Card className="eco-pop overflow-hidden border-ledger-forest/40">
      <div className="flex items-center justify-between gap-2 bg-ledger-forest px-4 py-2.5 text-ledger-forestInk">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider">
          <KeyRound size={13} /> Handover Pass
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-3.5 w-3.5 text-emerald-200"
          >
            <path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="eco-check-draw"
            />
          </svg>
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-ledger-forestInk/80">
          Share After Weighing
        </span>
      </div>

      <div className="px-4 pt-3.5 pb-3">
        {title ? (
          <h2 className="truncate text-sm font-bold text-ledger-ink">{title}</h2>
        ) : null}

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-ledger-ink">
                {buyerName}
              </p>
              {buyerVerified ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-ledger-forest/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ledger-forest">
                  <BadgeCheck size={11} /> NID Seal
                </span>
              ) : null}
            </div>
            {typeof ratePerKg === "number" ? (
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ledger-secondary">
                Agreed ৳{ratePerKg}/kg{eta ? ` · ETA ${eta}` : ""}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="relative border-t border-dashed border-ledger-border bg-ledger-recessed/55 px-4 py-3.5">
        <span
          aria-hidden="true"
          className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-ledger-border bg-ledger-canvas"
        />
        <span
          aria-hidden="true"
          className="absolute -right-2 -top-2 h-4 w-4 rounded-full border border-ledger-border bg-ledger-canvas"
        />

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ledger-muted">
              4-Digit Pickup OTP
            </p>
            <p className="mt-0.5 text-[11px] text-ledger-secondary">
              Confirm payment before sharing
            </p>
          </div>
          <div className="rounded-xl border border-ledger-forest/35 bg-ledger-surface px-3.5 py-2 shadow-ledger">
            <span className="font-mono text-[28px] font-bold leading-none tracking-[0.22em] tabular-nums text-ledger-forest">
              {otp}
            </span>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          {buyerPhone ? (
            <a
              href={`tel:${buyerPhone}`}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-forest bg-ledger-forest px-3 text-xs font-semibold text-ledger-forestInk transition active:scale-[0.98] hover:bg-ledger-forestHover ${
                showDetailsLink ? "" : "col-span-2"
              }`}
            >
              <Phone size={14} /> Call Buyer
            </a>
          ) : null}
          {showDetailsLink ? (
            <Link
              href={`/dashboard/household/posts/${postId}`}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink shadow-ledger transition active:scale-[0.98] hover:bg-ledger-recessed ${
                buyerPhone ? "" : "col-span-2"
              }`}
            >
              Pickup Details <ChevronRight size={14} />
            </Link>
          ) : null}
        </div>
      </div>
    </Card>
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
      showToast({ title: "Rating recorded", description: `${score}/5 stars submitted.` });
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
      title="Rate Transaction"
      subtitle={`How was your pickup with ${targetName}?`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-ledger-secondary">
            Score
          </p>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((value) => {
              const active = score >= value;
              const isSelectedExact = score === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScore(value)}
                  aria-label={`${value} stars`}
                  className={`flex min-h-[48px] items-center justify-center gap-1 rounded-xl border font-mono text-sm font-semibold tabular-nums transition-[transform,border-color,background-color,color] duration-150 active:scale-95 ${
                    active
                      ? "border-ledger-ochre bg-ledger-ochre/10 text-ledger-ochre"
                      : "border-ledger-border bg-ledger-recessed text-ledger-muted"
                  }`}
                >
                  <Star
                    key={`${value}-${isSelectedExact ? "pop" : "idle"}`}
                    size={15}
                    style={
                      isSelectedExact ? { animationDuration: "140ms" } : undefined
                    }
                    className={`transition-transform duration-150 ${
                      isSelectedExact ? "eco-value-pop " : ""
                    }${active ? "scale-105 fill-ledger-ochre text-ledger-ochre" : "scale-100"}`}
                  />
                  {value}
                </button>
              );
            })}
          </div>
        </div>

        <TextareaField
          label="Comment (optional)"
          placeholder="Punctual pickup, accurate digital scale..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2.5 text-xs font-medium text-ledger-crimson"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? (
            <>
              <LoaderCircle size={16} className="animate-spin" /> Submitting...
            </>
          ) : (
            "Submit Rating"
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
        setError(result.error?.message ?? "Unable to file dispute.");
        return;
      }
      setDetails("");
      showToast({
        title: "Dispute filed",
        description: "An admin will review your report shortly.",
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
      title="Report Issue"
      subtitle={postTitle}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <SelectField
          label="Issue reason"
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
          placeholder="Explain what happened with weight, payment, or pickup timing..."
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2.5 text-xs font-medium text-ledger-crimson"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="danger" disabled={busy} className="w-full">
          {busy ? (
            <>
              <LoaderCircle size={16} className="animate-spin" /> Submitting...
            </>
          ) : (
            "Submit Dispute"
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
      setNotice("Profile saved.");
      showToast({ title: "Profile updated" });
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

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ledger-ink">
              {user.fullName}
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-ledger-secondary">
              {user.phone}
            </p>
            <p className="mt-0.5 text-xs text-ledger-muted">{user.email}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded-md border border-ledger-border bg-ledger-recessed px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ledger-secondary">
              {user.role}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-ledger-ink">
              <Star size={13} className="fill-ledger-ochre text-ledger-ochre" />
              {user.ratingCount > 0 ? user.ratingAvg.toFixed(1) : "New"}
              <span className="text-ledger-muted">({user.ratingCount})</span>
            </span>
          </div>
        </div>

        {user.recyclerProfile ? (
          <div className="mt-4 flex items-center justify-between border-t border-ledger-border pt-3">
            <div>
              <p className="text-xs font-semibold text-ledger-ink">
                {user.recyclerProfile.businessName}
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ledger-muted">
                NID: {user.recyclerProfile.nidNumber ?? "Submitted"}
              </p>
            </div>
            {user.recyclerProfile.verificationStatus === "VERIFIED" ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-ledger-forest/35 bg-ledger-forest/10 px-2 py-1 text-[11px] font-semibold text-ledger-forest">
                <BadgeCheck size={13} /> Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-ledger-ochre/35 bg-ledger-ochre/10 px-2 py-1 text-[11px] font-semibold text-ledger-ochre">
                <ShieldAlert size={13} />{" "}
                {user.recyclerProfile.verificationStatus}
              </span>
            )}
          </div>
        ) : null}
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ledger-ink">Display Theme</h3>
            <p className="mt-0.5 text-xs text-ledger-secondary">
              Daylight paper is optimized for outdoor sunlight.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Color theme"
            className="grid grid-cols-2 gap-1 rounded-xl border border-ledger-border bg-ledger-recessed p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={theme === "light"}
              onClick={() => setTheme("light")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition ${
                theme === "light"
                  ? "bg-ledger-surface text-ledger-ink shadow-ledger"
                  : "text-ledger-muted hover:text-ledger-ink"
              }`}
            >
              <Sun size={14} /> Paper
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === "dark"}
              onClick={() => setTheme("dark")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition ${
                theme === "dark"
                  ? "bg-ledger-surface text-ledger-ink shadow-ledger"
                  : "text-ledger-muted hover:text-ledger-ink"
              }`}
            >
              <Moon size={14} /> Dark
            </button>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <h3 className="text-sm font-bold text-ledger-ink">
            Location &amp; Service Settings
          </h3>

          <Field
            label="Area / Thana"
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
              <LoaderCircle size={15} className="animate-spin text-ledger-forest" />
            ) : (
              <LocateFixed size={15} className="text-ledger-forest" />
            )}
            {gpsBusy ? "Reading GPS..." : "Refresh Current GPS Coordinates"}
          </Button>

          {coords ? (
            <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ledger-secondary">
              <MapPin size={12} className="text-ledger-forest" />
              {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </p>
          ) : null}

          {user.role === "RECYCLER" ? (
            <div>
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
                      onClick={() => setRadius(km)}
                      className={`min-h-[48px] rounded-xl border font-mono text-xs tabular-nums transition active:scale-[0.98] ${
                        selected
                          ? "border-ledger-forest bg-ledger-forest font-semibold text-ledger-forestInk"
                          : "border-ledger-border bg-ledger-recessed text-ledger-secondary"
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
            <p className="flex items-center gap-1.5 text-xs font-medium text-ledger-forest">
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
              "Save Changes"
            )}
          </Button>
        </form>
      </Card>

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
        Sign Out
      </Button>
    </div>
  );
}
