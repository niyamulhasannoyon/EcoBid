import { Menu } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/site/brand";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#09090b]/75 backdrop-blur-2xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">
        <Brand />
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          <a href="#market-rates" className="text-sm text-zinc-400 transition hover:text-white">Market rates</a>
          <a href="#how-it-works" className="text-sm text-zinc-400 transition hover:text-white">How it works</a>
          <a href="#trust" className="text-sm text-zinc-400 transition hover:text-white">Why EcoBid</a>
        </nav>
        <div className="hidden items-center gap-3 sm:flex">
          <Link href="/login" className="px-3 py-2 text-sm font-medium text-zinc-300 transition hover:text-white">Login</Link>
          <Link href="/register">
            <Button size="small">Register</Button>
          </Link>
        </div>
        <details className="group relative sm:hidden">
          <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-xl border border-white/10 text-zinc-300 hover:bg-white/[0.06]">
            <Menu size={19} />
          </summary>
          <div className="absolute right-0 top-12 w-56 rounded-2xl border border-white/10 bg-[#111827] p-3 shadow-2xl">
            <a className="block rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5" href="#market-rates">Market rates</a>
            <a className="block rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5" href="#how-it-works">How it works</a>
            <a className="block rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5" href="#trust">Why EcoBid</a>
            <Link className="block rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5" href="/login">Login</Link>
            <Link className="mt-2 block rounded-lg bg-emerald-400 px-3 py-2.5 text-center text-sm font-semibold text-zinc-950" href="/register">Register</Link>
          </div>
        </details>
      </div>
    </header>
  );
}
