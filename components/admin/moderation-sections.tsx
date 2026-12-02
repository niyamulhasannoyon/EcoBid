"use client";

import { Check, LoaderCircle, RotateCcw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import type {
  DisputeItem,
  MarketRateItem,
  WasteCategory,
} from "@/types/marketplace";
import type { PasswordResetRecord } from "@/components/admin/admin-types";

export function DisputesSection({
  disputes,
  loading,
  busyId,
  onUpdateStatus,
}: {
  disputes: DisputeItem[];
  loading: boolean;
  busyId: string | null;
  onUpdateStatus: (id: string, status: "OPEN" | "RESOLVED") => void;
}) {
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return disputes.filter((d) => {
      if (filter !== "ALL" && d.status !== filter) return false;
      if (!q) return true;
      return (
        d.reason.toLowerCase().includes(q) ||
        d.details.toLowerCase().includes(q) ||
        (d.post?.title.toLowerCase().includes(q) ?? false) ||
        (d.reporter?.fullName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [disputes, filter, query]);

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5">
          {(["ALL", "OPEN", "RESOLVED"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === status
                  ? "bg-ledger-forest text-ledger-forestInk"
                  : "bg-ledger-recessed text-ledger-secondary hover:text-ledger-ink"
              }`}
            >
              {status === "ALL"
                ? `All (${disputes.length})`
                : status === "OPEN"
                  ? `Open (${disputes.filter((d) => d.status === "OPEN").length})`
                  : `Resolved (${disputes.filter((d) => d.status === "RESOLVED").length})`}
            </button>
          ))}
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
            placeholder="Search reason, listing, reporter..."
            aria-label="Search disputes"
            className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas pl-9 pr-3 text-xs text-ledger-ink placeholder:text-ledger-muted focus:border-ledger-forest focus:outline-none"
          />
        </div>
      </Card>

      {loading ? (
        <Card className="h-64 animate-pulse p-6" />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant="ledger"
          title="No disputes found"
          description="Transaction issues filed by households or recyclers will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((d) => (
            <Card key={d.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-ledger-ink">
                      {d.reason}
                    </h2>
                    <p className="mt-0.5 text-xs text-ledger-secondary">
                      {d.post?.title} · {d.post?.area}
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
                <p className="mt-3 rounded-xl border border-ledger-border bg-ledger-recessed/70 p-3 text-xs leading-relaxed text-ledger-ink">
                  {d.details}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-ledger-border pt-3 text-xs text-ledger-secondary">
                <div>
                  <p className="font-medium text-ledger-ink">
                    {d.reporter?.fullName} ({d.reporter?.role})
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-ledger-muted">
                    {d.reporter?.phone} ·{" "}
                    {new Date(d.createdAt).toLocaleDateString("en-BD")}
                  </p>
                </div>
                {d.status === "OPEN" ? (
                  <Button
                    size="small"
                    className="min-h-[36px] px-3 text-xs"
                    disabled={busyId === d.id}
                    onClick={() => onUpdateStatus(d.id, "RESOLVED")}
                  >
                    {busyId === d.id ? (
                      <LoaderCircle size={13} className="animate-spin" />
                    ) : (
                      <Check size={13} />
                    )}
                    Resolve
                  </Button>
                ) : (
                  <Button
                    size="small"
                    variant="secondary"
                    className="min-h-[36px] px-3 text-xs"
                    disabled={busyId === d.id}
                    onClick={() => onUpdateStatus(d.id, "OPEN")}
                  >
                    <RotateCcw size={13} />
                    Reopen
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResetsSection({
  resets,
  loading,
  busyId,
  onUpdateStatus,
}: {
  resets: PasswordResetRecord[];
  loading: boolean;
  busyId: string | null;
  onUpdateStatus: (id: string, status: "PENDING" | "HANDLED") => void;
}) {
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "HANDLED">("ALL");

  const filtered = useMemo(
    () =>
      resets.filter((req) => (filter === "ALL" ? true : req.status === filter)),
    [resets, filter],
  );

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap gap-1.5 p-4">
        {(["ALL", "PENDING", "HANDLED"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === status
                ? "bg-ledger-forest text-ledger-forestInk"
                : "bg-ledger-recessed text-ledger-secondary hover:text-ledger-ink"
            }`}
          >
            {status === "ALL"
              ? `All (${resets.length})`
              : status === "PENDING"
                ? `Pending (${resets.filter((r) => r.status === "PENDING").length})`
                : `Handled (${resets.filter((r) => r.status === "HANDLED").length})`}
          </button>
        ))}
      </Card>

      {loading ? (
        <Card className="h-56 animate-pulse p-6" />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant="ledger"
          title="No password reset requests"
          description="Submitted account recovery requests will appear here for support follow-up."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ledger-border bg-ledger-recessed/70 font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Account Identifier
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Submitted
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border">
                {filtered.map((req) => (
                  <tr
                    key={req.id}
                    className="transition hover:bg-ledger-recessed/40"
                  >
                    <td className="px-4 py-3.5 font-mono text-sm font-bold text-ledger-ink">
                      {req.identifier}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-ledger-muted">
                      {new Date(req.createdAt).toLocaleString("en-BD", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {req.status === "PENDING" ? (
                        <Button
                          size="small"
                          className="min-h-[36px] px-3 text-xs"
                          disabled={busyId === req.id}
                          onClick={() => onUpdateStatus(req.id, "HANDLED")}
                        >
                          <Check size={13} />
                          Mark Handled
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          variant="secondary"
                          className="min-h-[36px] px-3 text-xs"
                          disabled={busyId === req.id}
                          onClick={() => onUpdateStatus(req.id, "PENDING")}
                        >
                          <RotateCcw size={13} />
                          Reopen
                        </Button>
                      )}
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

export function RatesSection({
  rates,
  rateDrafts,
  loading,
  busyId,
  justConfirmedId,
  onChangeDraft,
  onSaveRate,
}: {
  rates: MarketRateItem[];
  rateDrafts: Record<string, { min: string; max: string }>;
  loading: boolean;
  busyId: string | null;
  justConfirmedId?: string | null;
  onChangeDraft: (category: WasteCategory, field: "min" | "max", value: string) => void;
  onSaveRate: (category: WasteCategory) => void;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="eco-shimmer h-48 p-5" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rates.map((rate) => {
        const draft = rateDrafts[rate.category] ?? {
          min: String(rate.minPriceBdt),
          max: String(rate.maxPriceBdt),
        };
        const meta = WASTE_CATEGORY_META[rate.category];
        const minNum = Number(draft.min);
        const maxNum = Number(draft.max);
        const invalid =
          Number.isNaN(minNum) ||
          Number.isNaN(maxNum) ||
          minNum <= 0 ||
          maxNum < minNum;
        const isDirty =
          minNum !== rate.minPriceBdt || maxNum !== rate.maxPriceBdt;

        return (
          <Card key={rate.id} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ledger-ink">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: meta.swatchColor }}
                    />
                    {meta.label}
                  </h2>
                  <p className="mt-1 text-[11px] text-ledger-muted">
                    {meta.examples}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-ledger-forest/10 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-ledger-forest">
                  ৳{rate.minPriceBdt}–{rate.maxPriceBdt}/kg
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <Field
                  label="Min (৳/kg)"
                  type="number"
                  inputMode="decimal"
                  inputClassName="font-mono font-semibold tabular-nums"
                  value={draft.min}
                  onChange={(e) =>
                    onChangeDraft(rate.category, "min", e.target.value)
                  }
                />
                <Field
                  label="Max (৳/kg)"
                  type="number"
                  inputMode="decimal"
                  inputClassName="font-mono font-semibold tabular-nums"
                  value={draft.max}
                  onChange={(e) =>
                    onChangeDraft(rate.category, "max", e.target.value)
                  }
                />
              </div>
              {invalid ? (
                <p className="mt-2 text-[11px] font-medium text-ledger-crimson">
                  Max price must be greater than or equal to min price (&gt; 0).
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-ledger-border pt-3">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ledger-muted">
                {justConfirmedId === rate.category ? (
                  <>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="h-3.5 w-3.5 text-ledger-forest"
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
                    <span className="font-semibold text-ledger-forest">Saved</span>
                  </>
                ) : isDirty ? (
                  "Unsaved changes"
                ) : (
                  "Synced"
                )}
              </span>
              <Button
                size="small"
                variant={isDirty ? "primary" : "secondary"}
                className="min-h-[38px] px-3.5 text-xs"
                disabled={busyId === rate.category || invalid || !isDirty}
                onClick={() => onSaveRate(rate.category)}
              >
                {busyId === rate.category ? (
                  <LoaderCircle size={14} className="animate-spin" />
                ) : (
                  <Check size={14} />
                )}
                Save Rate
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
