import Link from "next/link";

export function Brand({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[44px] items-center gap-2.5 active:scale-[0.98]"
      aria-label="EcoBid"
    >
      <span
        aria-hidden="true"
        className={`flex flex-col justify-center gap-[3px] rounded-lg border border-[#27272A] bg-[#121215] px-1.5 ${
          compact ? "h-8 w-8" : "h-9 w-9"
        }`}
      >
        <span className="h-[2px] w-full bg-[#10B981]" />
        <span className="h-[2px] w-2/3 bg-[#FAFAFA]" />
        <span className="h-[2px] w-full bg-[#A1A1AA]" />
      </span>
      <span className="text-base font-semibold tracking-tight text-[#FAFAFA]">
        EcoBid
      </span>
    </Link>
  );
}
