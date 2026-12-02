import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "default" | "small";
};

export function Button({
  variant = "primary",
  size = "default",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ledger-forest focus-visible:ring-offset-2 focus-visible:ring-offset-ledger-canvas disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "small" ? "min-h-[44px] px-3.5 text-xs" : "min-h-[48px] px-4 text-sm"
      } ${
        variant === "primary"
          ? "border-ledger-forest bg-ledger-forest font-semibold text-ledger-forestInk hover:bg-ledger-forestHover"
          : variant === "secondary"
            ? "border-ledger-border bg-ledger-surface text-ledger-ink shadow-ledger hover:bg-ledger-recessed"
            : variant === "danger"
              ? "border-ledger-crimson/35 bg-ledger-crimson/10 text-ledger-crimson hover:bg-ledger-crimson/15"
              : "border-transparent bg-transparent text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
      } ${className}`}
      {...props}
    />
  );
}
