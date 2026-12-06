"use client";

import Link from "next/link";

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <img
      src="/brand/icon.png"
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0 object-contain select-none"
    />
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
      aria-label="ReValue"
    >
      <BrandMark size={compact ? 30 : 34} />
      <span className="flex flex-col">
        <span className="text-[17px] font-extrabold leading-none tracking-[-0.03em]">
          <span className={inverted ? "text-white" : "text-[#0E4B23] dark:text-[#4ADE80]"}>
            Re
          </span>
          <span className={inverted ? "text-[#FBBF24]" : "text-[#E89B0C]"}>
            Value
          </span>
        </span>
        {subtitle ? (
          <span
            className={`mt-1 text-[11px] font-medium leading-none ${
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
