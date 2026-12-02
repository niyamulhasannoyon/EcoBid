import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/site/brand";

export default function LoginPage() {
  return (
    <main className="min-h-screen">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 lg:px-8">
        <Brand />
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white">
          <ArrowLeft size={15} /> <span className="hidden sm:inline">Back to home</span>
        </Link>
      </div>
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-8 lg:grid-cols-[1fr_.85fr] lg:px-8 lg:pt-20">
        <section className="hidden lg:block">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-1.5 text-xs text-emerald-200">
            <ShieldCheck size={14} /> Your neighborhood, better connected
          </div>
          <h2 className="max-w-xl text-5xl font-semibold leading-[1.08] tracking-tight text-white">
            Welcome back to a cleaner way to trade.
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-zinc-400">
            Your next fair offer is only a sign-in away. See your posts, bids, and pickups in one place.
          </p>
          <div className="mt-10 rounded-2xl border border-white/[0.08] bg-[#111827]/60 p-5">
            <p className="text-sm leading-6 text-zinc-300">“A good recycling system makes it easy to do the right thing — and valuable too.”</p>
            <p className="mt-4 text-xs font-medium text-emerald-300">The EcoBid promise</p>
          </div>
        </section>
        <div className="mx-auto w-full max-w-md">
          <LoginForm />
          <p className="mt-5 text-center text-xs text-zinc-600">Your account is protected with secure, encrypted sessions.</p>
        </div>
      </div>
    </main>
  );
}
