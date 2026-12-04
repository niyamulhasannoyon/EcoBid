"use client";

import Link from "next/link";
import { useId } from "react";

export function BrandMark({ size = 34 }: { size?: number }) {
  const gradId = `revalue-mark-grad-${useId()}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="0"
          y1="0"
          x2="512"
          y2="512"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#14532D" />
          <stop offset="100%" stopColor="#056644" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${gradId})`} />
      <polygon points="256,196 308,256 256,316 204,256" fill="#FFFFFF" />
      <path
        d="M168 198 A106 106 0 0 1 344 198"
        stroke="#FFFFFF"
        strokeWidth="28"
        strokeLinecap="round"
      />
      <circle cx="145" cy="204" r="16" fill="#FFFFFF" />
      <path
        d="M324 210 H364 V170"
        stroke="#FFFFFF"
        strokeWidth="28"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M344 314 A106 106 0 0 1 168 314"
        stroke="#FFFFFF"
        strokeWidth="28"
        strokeLinecap="round"
      />
      <circle cx="367" cy="308" r="16" fill="#FFFFFF" />
      <path
        d="M188 302 H148 V342"
        stroke="#FFFFFF"
        strokeWidth="28"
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
      aria-label="ReValue"
    >
      <BrandMark size={compact ? 30 : 34} />
      <span className="flex flex-col">
        <span
          className={`text-[17px] font-extrabold leading-none tracking-[-0.03em] ${
            inverted ? "text-white" : "text-ledger-ink"
          }`}
        >
          ReValue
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
