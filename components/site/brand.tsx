import Link from "next/link";

export function BrandMark({ size = 32 }: { size?: number }) {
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
        rx="9"
        fill="var(--accent-primary)"
      />
      <path
        d="M11.5 14H22.5L19.2 10.7"
        stroke="var(--accent-primary-fg)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24.5 22H13.5L16.8 25.3"
        stroke="var(--accent-primary-fg)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="2.1" fill="#ECFDF5" />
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
      <BrandMark size={compact ? 28 : 32} />
      <span className="text-[17px] font-bold leading-none tracking-[-0.025em] text-ledger-ink">
        EcoBid
      </span>
    </Link>
  );
}
