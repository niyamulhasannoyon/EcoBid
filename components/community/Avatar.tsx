"use client";

export function Avatar({
  initials,
  color,
  size = "md",
  label,
}: {
  initials: string;
  color: { bg: string; text: string };
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const sizeClass =
    size === "sm"
      ? "h-7 w-7 text-[10px] rounded-full"
      : size === "lg"
        ? "h-11 w-11 text-sm rounded-2xl"
        : "h-10 w-10 text-xs rounded-full";

  return (
    <span
      aria-label={label}
      aria-hidden={!label}
      style={{ backgroundColor: color.bg, color: color.text }}
      className={`inline-flex shrink-0 items-center justify-center font-bold tracking-tight shadow-sm select-none ${sizeClass}`}
    >
      {initials}
    </span>
  );
}
