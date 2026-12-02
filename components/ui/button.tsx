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
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "small" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm"
      } ${
        variant === "primary"
          ? "border-emerald-500 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
          : variant === "secondary"
            ? "border-zinc-800 bg-[#111113] text-zinc-200 hover:border-zinc-700 hover:bg-zinc-900"
            : "border-transparent bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
      } ${className}`}
      {...props}
    />
  );
}
