import { Recycle } from "lucide-react";
import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="EcoBid home">
      <span className={`grid place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-emerald-500 text-zinc-950 shadow-[0_6px_24px_rgba(16,185,129,0.18)] ${compact ? "h-8 w-8" : "h-10 w-10"}`}>
        <Recycle size={compact ? 17 : 20} strokeWidth={2.5} />
      </span>
      <span className="text-lg font-bold tracking-tight text-white">
        Eco<span className="text-emerald-300">Bid</span>
      </span>
    </Link>
  );
}
