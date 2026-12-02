"use client";

import {
  BadgeCheck,
  Eye,
  LoaderCircle,
  Search,
  Star,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminRecyclerRecord } from "@/components/admin/admin-types";

type StatusFilter = "ALL" | "PENDING" | "VERIFIED" | "REJECTED";

export function RecyclersSection({
  recyclers,
  loading,
  busyId,
  justConfirmedId,
  onVerify,
  onInspectNid,
}: {
  recyclers: AdminRecyclerRecord[];
  loading: boolean;
  busyId: string | null;
  justConfirmedId?: string | null;
  onVerify: (id: string, status: "VERIFIED" | "REJECTED") => void;
  onInspectNid: (src: string, title: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");

  const counts = useMemo(
    () => ({
      ALL: recyclers.length,
      PENDING: recyclers.filter((r) => r.verificationStatus === "PENDING").length,
      VERIFIED: recyclers.filter((r) => r.verificationStatus === "VERIFIED")
        .length,
      REJECTED: recyclers.filter((r) => r.verificationStatus === "REJECTED")
        .length,
    }),
    [recyclers],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recyclers.filter((rec) => {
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
  }, [recyclers, statusFilter, query]);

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
            aria-label="Search recyclers"
            className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas pl-9 pr-3 text-xs text-ledger-ink placeholder:text-ledger-muted focus:border-ledger-forest focus:outline-none"
          />
        </div>
      </Card>

      {loading ? (
        <Card className="eco-shimmer h-64 p-6" />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant="ledger"
          title="No matching recyclers"
          description="Try adjusting your status filter or search query."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ledger-border bg-ledger-recessed/70 font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Business & Owner
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Coverage
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    NID Document
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border">
                {filtered.map((rec) => (
                  <tr
                    key={rec.id}
                    className="transition hover:bg-ledger-recessed/40"
                  >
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
                        {rec.serviceRadiusKm} km radius
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs font-semibold tabular-nums text-ledger-ink">
                        {rec.nidNumber}
                      </p>
                      {rec.nidPhotoUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            onInspectNid(
                              rec.nidPhotoUrl as string,
                              `${rec.businessName} NID`,
                            )
                          }
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-ledger-forest hover:underline"
                        >
                          <Eye size={12} />
                          Inspect NID photo
                        </button>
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
                          <svg
                            aria-label="Approved"
                            viewBox="0 0 24 24"
                            fill="none"
                            className="h-4 w-4 text-ledger-forest"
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
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
