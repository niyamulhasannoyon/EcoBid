"use client";

import { Check } from "lucide-react";

export function SoldBadge({ status }: { status?: string }) {
  const label =
    status === "BID_ACCEPTED" || status === "PICKUP_IN_PROGRESS"
      ? "Sold ✓"
      : "Sold ✓";

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ledger-glassBorder bg-ledger-forest/12 px-2.5 py-0.5 text-[11px] font-bold text-ledger-accentInk">
      <Check size={11} strokeWidth={2.8} aria-hidden="true" />
      {label.replace(" ✓", "")}
    </span>
  );
}
