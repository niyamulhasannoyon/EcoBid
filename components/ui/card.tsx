import type { HTMLAttributes } from "react";

export function Card({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-xl border border-ledger-border bg-ledger-surface shadow-ledger ${className}`}
      {...props}
    />
  );
}
