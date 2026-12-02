import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

export function EmptyScaleIllustration() {
  return (
    <svg
      width="64"
      height="56"
      viewBox="0 0 64 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="mx-auto text-ledger-muted"
    >
      <path
        d="M32 10V46M20 46H44"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M14 18H50"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M14 18L9 31H19L14 18Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M50 18L45 31H55L50 18Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="18" r="2.5" fill="var(--accent-ochre)" />
    </svg>
  );
}

export function EmptyLedgerIllustration() {
  return (
    <svg
      width="64"
      height="56"
      viewBox="0 0 64 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="mx-auto text-ledger-muted"
    >
      <rect
        x="16"
        y="8"
        width="32"
        height="40"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M23 18H41M23 26H41M23 34H33"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="39" cy="34" r="2.5" fill="var(--accent-primary)" />
    </svg>
  );
}

export function EmptyState({
  variant = "ledger",
  title,
  description,
  action,
}: {
  variant?: "scale" | "ledger";
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="px-5 py-7 text-center">
      {variant === "scale" ? (
        <EmptyScaleIllustration />
      ) : (
        <EmptyLedgerIllustration />
      )}
      <p className="mt-3 text-sm font-semibold text-ledger-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-ledger-secondary">
        {description}
      </p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </Card>
  );
}
