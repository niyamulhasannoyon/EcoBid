import { Menu } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/site/brand";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-[#09090B]">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">
        <Brand />
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          <a href="#market-rates" className="text-sm text-zinc-400 transition hover:text-zinc-100">Rates</a>
          <a href="#how-it-works" className="text-sm text-zinc-400 transition hover:text-zinc-100">How it works</a>
          <a href="#trust" className="text-sm text-zinc-400 transition hover:text-zinc-100">Safety</a>
        </nav>
        <div className="hidden items-center gap-3 sm:flex">
          <Link href="/login" className="px-3 py-2 text-sm font-medium text-zinc-300 transition hover:text-zinc-100">Login</Link>
          <Link
            href="/register"
            className="inline-flex h-8 items-center justify-center rounded-md border border-emerald-500 bg-emerald-500 px-3 text-xs font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
          >
            Register
          </Link>
        </div>
        <details className="group relative sm:hidden">
          <summary className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-md border border-zinc-800 text-zinc-300 hover:bg-zinc-900">
            <Menu size={19} />
          </summary>
          <div className="absolute right-0 top-12 w-56 rounded-lg border border-zinc-800 bg-[#111113] p-2">
            <a className="block rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900" href="#market-rates">Rates</a>
            <a className="block rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900" href="#how-it-works">How it works</a>
            <a className="block rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900" href="#trust">Safety</a>
            <Link className="block rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900" href="/login">Login</Link>
            <Link className="mt-2 block rounded-md bg-emerald-500 px-3 py-2.5 text-center text-sm font-medium text-zinc-950" href="/register">Register</Link>
          </div>
        </details>
      </div>
    </header>
  );
}
