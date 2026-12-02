"use client";

import {
  BadgeCheck,
  Check,
  LoaderCircle,
  LocateFixed,
  LogOut,
  MapPin,
  ShieldAlert,
  Star,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import { apiFetch } from "@/lib/api-client";
import { DISPUTE_REASONS, SERVICE_RADII_KM } from "@/lib/constants";
import { getCurrentLocation } from "@/lib/device";
import type { User } from "@/types/auth";

const STATUS_STYLE_MAP: Record<string, string> = {
  OPEN: "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]",
  VERIFIED: "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]",
  ACCEPTED: "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]",
  COMPLETED: "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]",
  RESOLVED: "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]",
  PENDING: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  BID_ACCEPTED: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  PICKUP_IN_PROGRESS: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  REJECTED: "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#F43F5E]",
  CANCELLED: "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#F43F5E]",
  WITHDRAWN: "border-[#27272A] bg-[#1A1A1F] text-[#A1A1AA]",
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
};

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_STYLE_MAP[status] ??
    "border-[#27272A] bg-[#1A1A1F] text-[#A1A1AA]";
  const label = STATUS_LABEL_MAP[status] ?? status;

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide ${style}`}
    >
      {label}
    </span>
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
          <p className="mb-2 text-xs font-medium text-[#A1A1AA]">Score</p>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((value) => {
              const active = score >= value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScore(value)}
                  aria-label={`${value} stars`}
                  className={`flex min-h-[48px] items-center justify-center gap-1 rounded-xl border font-mono text-sm tabular-nums transition active:scale-[0.98] ${
                    active
                      ? "border-[#10B981] bg-[#10B981]/10 text-[#10B981]"
                      : "border-[#27272A] bg-[#1A1A1F] text-[#A1A1AA]"
                  }`}
                >
                  <Star
                    size={15}
                    className={active ? "fill-[#10B981] text-[#10B981]" : ""}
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
            className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs text-[#F43F5E]"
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
            className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs text-[#F43F5E]"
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
      setNotice(`GPS updated (${next.lat.toFixed(4)}, ${next.lng.toFixed(4)}). Save to apply.`);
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
      const { response, result } = await apiFetch<{ user: User }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          area,
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
          ...(user.role === "RECYCLER" ? { serviceRadiusKm: radius } : {}),
        }),
      });
      if (!response.ok || !result.success || !result.data) {
        setError(result.error?.message ?? "Unable to save profile.");
        return;
      }
      setUser(result.data.user);
      setNotice("Profile saved.");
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
            <h2 className="text-base font-semibold text-[#FAFAFA]">
              {user.fullName}
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-[#A1A1AA]">
              {user.phone}
            </p>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">{user.email}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded-md border border-[#27272A] bg-[#1A1A1F] px-2 py-0.5 font-mono text-[10px] font-medium text-[#FAFAFA]">
              {user.role}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[#FAFAFA]">
              <Star size={13} className="fill-[#10B981] text-[#10B981]" />
              {user.ratingCount > 0 ? user.ratingAvg.toFixed(1) : "—"}
              <span className="text-[#A1A1AA]">({user.ratingCount})</span>
            </span>
          </div>
        </div>

        {user.recyclerProfile ? (
          <div className="mt-4 flex items-center justify-between border-t border-[#27272A] pt-3">
            <div>
              <p className="text-xs font-medium text-[#FAFAFA]">
                {user.recyclerProfile.businessName}
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                NID: {user.recyclerProfile.nidNumber ?? "Submitted"}
              </p>
            </div>
            {user.recyclerProfile.verificationStatus === "VERIFIED" ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-[11px] font-medium text-[#10B981]">
                <BadgeCheck size={13} /> Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-1 text-[11px] font-medium text-[#F59E0B]">
                <ShieldAlert size={13} />{" "}
                {user.recyclerProfile.verificationStatus}
              </span>
            )}
          </div>
        ) : null}
      </Card>

      <Card className="p-4">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <h3 className="text-sm font-semibold text-[#FAFAFA]">
            Location & Service Settings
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
              <LoaderCircle size={15} className="animate-spin text-[#10B981]" />
            ) : (
              <LocateFixed size={15} className="text-[#10B981]" />
            )}
            {gpsBusy ? "Reading GPS..." : "Refresh Current GPS Coordinates"}
          </Button>

          {coords ? (
            <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
              <MapPin size={12} className="text-[#10B981]" />
              {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </p>
          ) : null}

          {user.role === "RECYCLER" ? (
            <div>
              <p className="mb-2 text-xs font-medium text-[#A1A1AA]">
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
                          ? "border-[#10B981] bg-[#10B981]/10 font-semibold text-[#10B981]"
                          : "border-[#27272A] bg-[#1A1A1F] text-[#A1A1AA]"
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
            <p className="flex items-center gap-1.5 text-xs text-[#10B981]">
              <Check size={14} /> {notice}
            </p>
          ) : null}
          {error ? (
            <p className="text-xs text-[#F43F5E]" role="alert">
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
