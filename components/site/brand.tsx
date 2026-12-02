import Link from "next/link";

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="8"
        fill="var(--accent-primary)"
      />
      <rect
        x="6.5"
        y="6.5"
        width="23"
        height="23"
        rx="5"
        stroke="var(--accent-primary-fg)"
        strokeWidth="1.75"
      />
      <path
        d="M11 13.5H21.5L18.5 10.5"
        stroke="var(--accent-primary-fg)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 22.5H14.5L17.5 25.5"
        stroke="var(--accent-primary-fg)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 15.2L20.8 18L18 20.8L15.2 18L18 15.2Z"
        fill="#D97706"
      />
    </svg>
  );
}

export function Brand({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[44px] items-center gap-2.5 active:scale-[0.98]"
      aria-label="EcoBid"
    >
      <BrandMark size={compact ? 30 : 34} />
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-bold tracking-tight text-ledger-ink">
          EcoBid
        </span>
        {!compact ? (
          <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-ledger-muted">
            Dhaka Ledger
          </span>
        ) : null}
      </span>
    </Link>
  );
}
