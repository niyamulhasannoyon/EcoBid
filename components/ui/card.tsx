import type { HTMLAttributes } from "react";

export function Card({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-[#111827]/75 shadow-[0_18px_60px_rgba(0,0,0,0.2)] backdrop-blur-xl ${className}`}
      {...props}
    />
  );
}
