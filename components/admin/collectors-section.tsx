"use client";

import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  FileSearch,
  LoaderCircle,
  Search,
  Star,
  X,
} from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/api-client";
import type { AdminCollectorRecord } from "@/components/admin/admin-types";

interface NidOcrResult {
  isBangladeshNid: boolean;
  imageQuality: "CLEAR" | "BLURRY" | "CROPPED" | "UNREADABLE";
  extractedNameEn: string | null;
  extractedNameBn: string | null;
  extractedNidDigits: string | null;
  warnings: string[];
  summary: string;
  nidNumberMatch: boolean;
  nameMatch: boolean;
  recommendation: "LIKELY_MATCH" | "REVIEW_CAREFULLY" | "MISMATCH";
}

interface NidOcrState {
  loading: boolean;
  open: boolean;
  result?: NidOcrResult;
  error?: string;
}

const RECOMMENDATION_BADGE: Record<
  NidOcrResult["recommendation"],
  { label: string; className: string }
> = {
  LIKELY_MATCH: {
    label: "Likely match",
    className:
      "border-ledger-forest/35 bg-ledger-forest/10 text-ledger-accentInk",
  },
  REVIEW_CAREFULLY: {
    label: "Review carefully",
    className: "border-ledger-ochre/40 bg-ledger-ochre/10 text-ledger-ochre",
  },
  MISMATCH: {
    label: "Mismatch",
    className:
      "border-ledger-crimson/35 bg-ledger-crimson/10 text-ledger-crimson",
  },
};

type StatusFilter = "ALL" | "PENDING" | "VERIFIED" | "REJECTED";

export function CollectorsSection({
  collectors,
  hubs,
  loading,
  busyId,
  justConfirmedId,
  onVerify,
  onAssignHub,
  onInspectNid,
}: {
  collectors: AdminCollectorRecord[];
  hubs: Array<{ id: string; name: string; area: string }>;
  loading: boolean;
  busyId: string | null;
  justConfirmedId?: string | null;
  onVerify: (id: string, status: "VERIFIED" | "REJECTED") => void;
  onAssignHub: (id: string, assignedHubId: string | null) => void;
  onInspectNid: (src: string, title: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [ocrById, setOcrById] = useState<Record<string, NidOcrState>>({});

  const handleOcrCheck = async (recId: string) => {
    setOcrById((prev) => ({
      ...prev,
      [recId]: {
        loading: true,
        open: true,
        result: prev[recId]?.result,
      },
    }));

    try {
      const { response, result } = await apiFetch<NidOcrResult>(
        `/api/admin/collectors/${recId}/ocr-check`,
        { method: "POST" },
      );

      if (!response.ok || !result.success || !result.data) {
        setOcrById((prev) => ({
          ...prev,
          [recId]: {
            loading: false,
            open: true,
            error:
              result.error?.message ?? "Unable to verify NID photo right now.",
          },
        }));
        return;
      }

      setOcrById((prev) => ({
        ...prev,
        [recId]: {
          loading: false,
          open: true,
          result: result.data,
        },
      }));
    } catch {
      setOcrById((prev) => ({
        ...prev,
        [recId]: {
          loading: false,
          open: true,
          error: "Connection error while checking NID.",
        },
      }));
    }
  };

  const toggleOcrPanel = (recId: string) => {
    setOcrById((prev) => {
      const current = prev[recId];
      if (!current) return prev;
      return {
        ...prev,
        [recId]: { ...current, open: !current.open },
      };
    });
  };

  const counts = useMemo(
    () => ({
      ALL: collectors.length,
      PENDING: collectors.filter((r) => r.verificationStatus === "PENDING").length,
      VERIFIED: collectors.filter((r) => r.verificationStatus === "VERIFIED")
        .length,
      REJECTED: collectors.filter((r) => r.verificationStatus === "REJECTED")
        .length,
    }),
    [collectors],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return collectors.filter((rec) => {
      if (statusFilter !== "ALL" && rec.verificationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        rec.businessName.toLowerCase().includes(q) ||
        rec.user.fullName.toLowerCase().includes(q) ||
        rec.user.phone.toLowerCase().includes(q) ||
        rec.user.area.toLowerCase().includes(q) ||
        rec.nidNumber.toLowerCase().includes(q)
      );
    });
  }, [collectors, statusFilter, query]);

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "PENDING", "VERIFIED", "REJECTED"] as StatusFilter[]).map(
            (status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === status
                    ? "bg-ledger-forest text-ledger-forestInk"
                    : "bg-ledger-recessed text-ledger-secondary hover:text-ledger-ink"
                }`}
              >
                <span>
                  {status === "ALL"
                    ? "All"
                    : status.charAt(0) + status.slice(1).toLowerCase()}
                </span>
                <span className="font-mono text-[10px] opacity-80">
                  {counts[status]}
                </span>
              </button>
            ),
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ledger-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search business, owner, NID, area..."
            aria-label="Search collectors"
            className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas pl-9 pr-3 text-xs text-ledger-ink placeholder:text-ledger-muted focus:border-ledger-forest focus:outline-none"
          />
        </div>
      </Card>

      {loading ? (
        <div className="h-64 rounded-xl bg-ledger-recessed" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No collectors found"
          description="Try a different filter or search."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ledger-border bg-ledger-recessed text-xs font-medium text-ledger-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Business
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Area
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    NID
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border">
                {filtered.map((rec) => {
                  const ocrState = ocrById[rec.id];
                  return (
                    <Fragment key={rec.id}>
                      <tr className="transition hover:bg-ledger-recessed/40">
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-bold text-ledger-ink">
                        {rec.businessName}
                      </p>
                      <p className="mt-0.5 text-xs text-ledger-secondary">
                        {rec.user.fullName} ·{" "}
                        <span className="font-mono tabular-nums">
                          {rec.user.phone}
                        </span>
                      </p>
                      {rec.user.ratingCount > 0 ? (
                        <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-ledger-ochre">
                          <Star size={11} className="fill-current" />
                          {rec.user.ratingAvg.toFixed(1)} ({rec.user.ratingCount})
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ledger-ink">
                        {rec.user.area}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ledger-muted">
                        {rec.serviceRadiusKm} km · {rec.vehicleType}
                      </p>
                      <select
                        value={rec.assignedHubId ?? ""}
                        disabled={busyId === rec.id}
                        onChange={(e) =>
                          onAssignHub(rec.id, e.target.value || null)
                        }
                        aria-label={`Assign hub for ${rec.businessName}`}
                        className="mt-1.5 h-8 w-full max-w-[160px] rounded-lg border border-ledger-border bg-ledger-surface px-2 text-[11px] font-medium text-ledger-ink"
                      >
                        <option value="">Unassigned Hub</option>
                        {hubs.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs font-semibold tabular-nums text-ledger-ink">
                        {rec.nidNumber}
                      </p>
                      {rec.nidPhotoUrl ? (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onInspectNid(
                                rec.nidPhotoUrl as string,
                                `${rec.businessName} NID`,
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-ledger-forest hover:underline"
                          >
                            <Eye size={12} />
                            Inspect NID photo
                          </button>
                          <button
                            type="button"
                            disabled={ocrState?.loading}
                            onClick={() => void handleOcrCheck(rec.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-ledger-border bg-ledger-recessed px-2 py-0.5 text-[11px] font-semibold text-ledger-ink transition hover:border-ledger-forest/60 disabled:opacity-50"
                          >
                            {ocrState?.loading ? (
                              <LoaderCircle size={11} className="animate-spin text-ledger-forest" />
                            ) : (
                              <FileSearch size={11} className="text-ledger-forest" />
                            )}
                            Verify NID
                          </button>
                          {ocrState && (ocrState.result || ocrState.error) ? (
                            <button
                              type="button"
                              onClick={() => toggleOcrPanel(rec.id)}
                              aria-label={
                                ocrState.open
                                  ? "Collapse NID check"
                                  : "Expand NID check"
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ledger-muted hover:text-ledger-ink"
                            >
                              {ocrState.open ? (
                                <ChevronUp size={12} />
                              ) : (
                                <ChevronDown size={12} />
                              )}
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <span className="mt-1 block text-[11px] text-ledger-muted">
                          No photo uploaded
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={rec.verificationStatus} />
                        {justConfirmedId === rec.id ? (
                          <span className="text-xs font-semibold text-ledger-forest">
                            Saved
                          </span>
                        ) : null}
                      </div>
                      {rec.verifiedAt ? (
                        <p className="mt-1 font-mono text-[10px] tabular-nums text-ledger-muted">
                          {new Date(rec.verifiedAt).toLocaleDateString("en-BD")}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="small"
                          className="min-h-[36px] px-2.5 text-xs"
                          disabled={
                            busyId === rec.id ||
                            rec.verificationStatus === "VERIFIED"
                          }
                          onClick={() => onVerify(rec.id, "VERIFIED")}
                        >
                          {busyId === rec.id ? (
                            <LoaderCircle size={13} className="animate-spin" />
                          ) : (
                            <BadgeCheck size={13} />
                          )}
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          className="min-h-[36px] px-2.5 text-xs"
                          disabled={
                            busyId === rec.id ||
                            rec.verificationStatus === "REJECTED"
                          }
                          onClick={() => onVerify(rec.id, "REJECTED")}
                        >
                          <X size={13} />
                          Reject
                        </Button>
                      </div>
                    </td>
                      </tr>
                      {ocrState?.open ? (
                        <tr className="bg-ledger-recessed/35">
                          <td colSpan={5} className="px-4 py-3">
                            {ocrState.loading ? (
                              <div className="flex items-center gap-2 text-xs text-ledger-secondary">
                                <LoaderCircle
                                  size={14}
                                  className="animate-spin text-ledger-forest"
                                />
                                <span>Checking NID photo...</span>
                              </div>
                            ) : ocrState.error ? (
                              <div className="flex items-center justify-between gap-2 rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2 text-xs text-ledger-crimson">
                                <span>{ocrState.error}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleOcrPanel(rec.id)}
                                  className="font-semibold underline"
                                >
                                  Dismiss
                                </button>
                              </div>
                            ) : ocrState.result ? (
                              <div className="space-y-2.5 rounded-xl border border-ledger-border bg-ledger-surface p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                        RECOMMENDATION_BADGE[
                                          ocrState.result.recommendation
                                        ].className
                                      }`}
                                    >
                                      {
                                        RECOMMENDATION_BADGE[
                                          ocrState.result.recommendation
                                        ].label
                                      }
                                    </span>
                                    <span className="rounded-md bg-ledger-recessed px-2 py-0.5 font-mono text-[11px] text-ledger-secondary">
                                      Quality: {ocrState.result.imageQuality}
                                    </span>
                                    {!ocrState.result.isBangladeshNid ? (
                                      <span className="rounded-md bg-ledger-crimson/10 px-2 py-0.5 text-[11px] font-semibold text-ledger-crimson">
                                        Not a Bangladesh NID
                                      </span>
                                    ) : null}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => toggleOcrPanel(rec.id)}
                                    className="text-[11px] font-medium text-ledger-muted hover:text-ledger-ink"
                                  >
                                    Hide
                                  </button>
                                </div>

                                <p className="text-xs text-ledger-secondary">
                                  {ocrState.result.summary}
                                </p>

                                <div className="grid gap-2 sm:grid-cols-2">
                                  <div className="rounded-lg border border-ledger-border bg-ledger-recessed/50 p-2">
                                    <div className="flex items-center justify-between text-[11px] text-ledger-muted">
                                      <span>NID Number</span>
                                      <span
                                        className={`font-semibold ${
                                          ocrState.result.nidNumberMatch
                                            ? "text-ledger-accentInk"
                                            : "text-ledger-crimson"
                                        }`}
                                      >
                                        {ocrState.result.nidNumberMatch
                                          ? "Exact match"
                                          : "No match"}
                                      </span>
                                    </div>
                                    <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <span className="block text-[10px] text-ledger-muted">
                                          Submitted
                                        </span>
                                        <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                                          {rec.nidNumber}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="block text-[10px] text-ledger-muted">
                                          OCR Extracted
                                        </span>
                                        <span className="font-mono font-semibold tabular-nums text-ledger-ink">
                                          {ocrState.result.extractedNidDigits ??
                                            "Not readable"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="rounded-lg border border-ledger-border bg-ledger-recessed/50 p-2">
                                    <div className="flex items-center justify-between text-[11px] text-ledger-muted">
                                      <span>Full Name</span>
                                      <span
                                        className={`font-semibold ${
                                          ocrState.result.nameMatch
                                            ? "text-ledger-accentInk"
                                            : "text-ledger-ochre"
                                        }`}
                                      >
                                        {ocrState.result.nameMatch
                                          ? "Name match"
                                          : "Check manually"}
                                      </span>
                                    </div>
                                    <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <span className="block text-[10px] text-ledger-muted">
                                          Submitted
                                        </span>
                                        <span className="font-medium text-ledger-ink">
                                          {rec.user.fullName}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="block text-[10px] text-ledger-muted">
                                          OCR Extracted
                                        </span>
                                        <span className="font-medium text-ledger-ink">
                                          {ocrState.result.extractedNameEn ??
                                            "Not readable"}
                                        </span>
                                        {ocrState.result.extractedNameBn ? (
                                          <span className="block text-[11px] text-ledger-secondary">
                                            {ocrState.result.extractedNameBn}
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {ocrState.result.warnings.length > 0 ? (
                                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-ledger-ochre">
                                    {ocrState.result.warnings.map((w, i) => (
                                      <li key={i}>{w}</li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
