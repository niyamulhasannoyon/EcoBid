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
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id="ecobid-mark-grad"
          x1="2"
          y1="2"
          x2="34"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--accent-primary)" />
          <stop offset="100%" stopColor="var(--accent-emerald)" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="10"
        fill="url(#ecobid-mark-grad)"
      />
      <rect
        x="2.6"
        y="2.6"
        width="30.8"
        height="30.8"
        rx="9.4"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.2"
      />
      <path
        d="M11 14H23L19.4 10.4"
        stroke="var(--accent-primary-fg)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 22H13L16.6 25.6"
        stroke="var(--accent-primary-fg)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({
  compact = false,
  href = "/",
  subtitle,
  inverted = false,
}: {
  compact?: boolean;
  href?: string;
  subtitle?: string;
  inverted?: boolean;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[44px] items-center gap-2.5 rounded-xl transition-transform duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
      aria-label="EcoBid"
    >
      <BrandMark size={compact ? 30 : 34} />
      <span className="flex flex-col">
        <span
          className={`text-[17px] font-extrabold leading-none tracking-[-0.03em] ${
            inverted ? "text-white" : "text-ledger-ink"
          }`}
        >
          EcoBid
        </span>
        {subtitle ? (
          <span
            className={`mt-1 text-[10px] font-medium leading-none tracking-wide ${
              inverted ? "text-white/75" : "text-ledger-muted"
            }`}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
