import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/site/brand";

const referenceRates = [
  { material: "PET plastic", price: "৳35–45" },
  { material: "Cardboard", price: "৳12–25" },
  { material: "Iron & metal", price: "৳35–80" },
  { material: "E-waste", price: "৳80–450" },
];

export default function LoginPage() {
  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[45%_55%]">
      <aside className="hidden min-h-screen flex-col border-r border-zinc-800 bg-[#0E0E11] px-10 py-9 lg:flex xl:px-14">
        <Brand />
        <div className="my-auto max-w-lg py-16">
          <p className="text-xs font-medium text-zinc-500">EcoBid · Dhaka</p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-zinc-100 xl:text-[2.75rem]">
            Sell household recyclables at transparent local rates.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-zinc-400">
            Compare offers from nearby buyers, then arrange a pickup that suits your area.
          </p>

          <div className="mt-9 overflow-hidden rounded-md border border-zinc-800">
            <div className="flex items-center justify-between border-b border-zinc-800 bg-[#111113] px-4 py-3">
              <h2 className="text-xs font-medium text-zinc-300">Reference rates</h2>
              <span className="text-[11px] text-zinc-500">BDT / kg</span>
            </div>
            <div className="divide-y divide-zinc-800/80 bg-[#09090B]">
              {referenceRates.map(({ material, price }) => (
                <div key={material} className="flex items-center justify-between px-4 py-3">
                  <span className="text-xs text-zinc-400">{material}</span>
                  <span className="font-mono text-xs tabular-nums text-zinc-200">{price}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-zinc-800 pt-4 text-[11px] text-zinc-500">
          <span>NID-reviewed buyers</span>
          <span aria-hidden="true">·</span>
          <span>On-site digital weighing</span>
          <span aria-hidden="true">·</span>
          <span>Zero listing fee</span>
        </div>
      </aside>

      <section className="flex min-h-screen flex-col px-5 py-5 sm:px-8 sm:py-7">
        <header className="flex items-center justify-between">
          <span className="lg:hidden">
            <Brand compact />
          </span>
          <span className="hidden lg:block" />
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-zinc-400 transition hover:text-zinc-100"
          >
            <ArrowLeft size={14} /> Back to home
          </Link>
        </header>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <LoginForm />
          <p className="mt-6 text-center text-[11px] text-zinc-500">
            Need help accessing your account? Contact EcoBid support.
          </p>
        </div>
      </section>
    </main>
  );
}
