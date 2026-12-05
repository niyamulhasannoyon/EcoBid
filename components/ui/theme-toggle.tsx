"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme/theme-provider";
import { triggerHaptic } from "@/lib/native";

export function ThemeToggle({
  className = "",
  variant = "box",
}: {
  className?: string;
  variant?: "box" | "ghost";
}) {
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && theme === "dark";
  const variantClasses =
    variant === "ghost"
      ? "h-9 w-9 rounded-full text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
      : "h-11 w-11 rounded-xl border border-ledger-border bg-ledger-surface text-ledger-secondary hover:border-ledger-forest/35 hover:bg-ledger-recessed hover:text-ledger-ink";
  const iconSize = variant === "ghost" ? 17 : 18;

  return (
    <button
      type="button"
      onClick={() => {
        void triggerHaptic("light");
        toggleTheme();
      }}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex shrink-0 items-center justify-center transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus ${variantClasses} ${className}`}
    >
      {isDark ? (
        <Sun size={iconSize} aria-hidden="true" className="text-amber-400" />
      ) : (
        <Moon size={iconSize} aria-hidden="true" />
      )}
    </button>
  );
}
