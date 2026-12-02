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
      className={`inline-flex items-center justify-center gap-2 rounded-xl border font-medium transition-[transform,background-color,border-color,color] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "small" ? "min-h-[44px] px-3.5 text-xs" : "min-h-[48px] px-4 text-sm"
      } ${
        variant === "primary"
          ? "border-[#10B981] bg-[#10B981] font-semibold text-[#09090B] hover:bg-[#0ea572]"
          : variant === "secondary"
            ? "border-[#27272A] bg-[#121215] text-[#FAFAFA] hover:bg-[#1A1A1F]"
            : variant === "danger"
              ? "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20"
              : "border-transparent bg-transparent text-[#A1A1AA] hover:bg-[#1A1A1F] hover:text-[#FAFAFA]"
      } ${className}`}
      {...props}
    />
  );
}
