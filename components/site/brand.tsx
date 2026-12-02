import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="EcoBid home">
      <span
        aria-hidden="true"
        className={`flex flex-col justify-center gap-[3px] border border-zinc-700 bg-zinc-950 px-1.5 ${
          compact ? "h-8 w-8 rounded-md" : "h-9 w-9 rounded-md"
        }`}
      >
        <span className="h-[2px] w-full bg-zinc-100" />
        <span className="h-[2px] w-2/3 bg-zinc-300" />
        <span className="h-[2px] w-full bg-zinc-300" />
      </span>
      <span className="text-base font-semibold tracking-tight text-zinc-100">
        EcoBid
      </span>
    </Link>
  );
}
