import { ArrowLeft, Leaf } from "lucide-react";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";
import { Brand } from "@/components/site/brand";
import type { UserRole } from "@/types/auth";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const params = await searchParams;
  const initialRole: UserRole = params.role === "RECYCLER" ? "RECYCLER" : "HOUSEHOLD";

  return (
    <main className="min-h-screen">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 lg:px-8">
        <Brand />
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white">
          <ArrowLeft size={15} /> <span className="hidden sm:inline">Back to home</span>
        </Link>
      </div>
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pb-14 pt-5 lg:grid-cols-[.75fr_1.25fr] lg:items-start lg:px-8 lg:pt-10">
        <aside className="hidden max-w-md pt-12 lg:block">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300">
            <Leaf size={23} />
          </span>
          <h2 className="mt-6 text-4xl font-semibold leading-tight tracking-tight text-white">
            Better recycling starts right here.
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-400">
            Join a local community making waste worth more. Fair offers, trusted pickups, and a cleaner Bangladesh.
          </p>
          <div className="mt-8 space-y-4 text-sm text-zinc-400">
            {["Compare offers from nearby recyclers", "Know your price in ৳ per kilogram", "Schedule pickup on your terms"].map((item) => (
              <p key={item} className="flex items-center gap-3"><span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400/10 text-emerald-300">✓</span>{item}</p>
            ))}
          </div>
        </aside>
        <div className="mx-auto w-full max-w-2xl">
          <RegisterForm initialRole={initialRole} />
          <p className="mt-5 text-center text-[11px] leading-5 text-zinc-600">
            By creating an account, you agree to EcoBid’s terms of service and privacy policy.
          </p>
        </div>
      </div>
    </main>
  );
}
