import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "default" | "small";
};

export function Button({
  variant = "primary",
  size = "default",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
        size === "small" ? "px-3 py-2 text-sm" : "px-5 py-3 text-sm"
      } ${
        variant === "primary"
          ? "bg-emerald-500 text-zinc-950 shadow-[0_8px_24px_rgba(16,185,129,0.16)] hover:-translate-y-0.5 hover:bg-emerald-400"
          : variant === "secondary"
            ? "border border-white/10 bg-white/[0.05] text-white hover:bg-white/10"
            : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
      } ${className}`}
      {...props}
    />
  );
}
