"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Brand } from "@/components/site/brand";
import { RegisterForm } from "@/components/auth/register-form";
import type { UserRole } from "@/types/auth";

const roleContext = {
  HOUSEHOLD: {
    title: "Sell household recyclables at a fair local price.",
    intro: "Post once, compare nearby offers, and confirm the final weight at pickup.",
    benefits: [
      "See offers from buyers serving your area",
      "Choose the pickup time that suits you",
      "Confirm weight before agreeing the final total",
    ],
    process: ["List materials", "Review per-kg bids", "Confirm pickup"],
  },
  RECYCLER: {
    title: "Find recyclable materials from nearby households.",
    intro: "Set a service radius, review listings, and make clear offers by material and weight.",
    benefits: [
      "Browse posts within your chosen service radius",
      "Submit a clear BDT/kg offer",
      "Complete NID review before bidding",
    ],
    process: ["Submit NID", "Set service area", "Review local posts"],
  },
} satisfies Record<
  UserRole,
  {
    title: string;
    intro: string;
    benefits: string[];
    process: string[];
  }
>;

export function RegisterLayout({ initialRole }: { initialRole: UserRole }) {
  const [role, setRole] = useState(initialRole);
  const context = roleContext[role];

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[45%_55%]">
      <aside className="hidden min-h-screen flex-col border-r border-zinc-800 bg-[#0E0E11] px-10 py-9 lg:sticky lg:top-0 lg:flex lg:h-screen xl:px-14">
        <Brand />
        <div className="my-auto max-w-lg py-12">
          <p className="text-xs font-medium text-zinc-500">
            {role === "HOUSEHOLD" ? "Household seller · Dhaka" : "Recycler buyer · Dhaka"}
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-zinc-100 xl:text-[2.75rem]">
            {context.title}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-zinc-400">
            {context.intro}
          </p>
          <ul className="mt-8 space-y-3">
            {context.benefits.map((benefit) => (
              <li key={benefit} className="flex items-start gap-3 text-sm text-zinc-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-500" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-zinc-800 pt-4">
          <p className="text-[11px] font-medium text-zinc-500">
            {role === "HOUSEHOLD" ? "SELLING PROCESS" : "BUYER SETUP"}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
            {context.process.map((step, index) => (
              <span key={step} className="inline-flex items-center gap-2">
                {index > 0 && <span aria-hidden="true" className="text-zinc-700">/</span>}
                {step}
              </span>
            ))}
          </div>
        </div>
      </aside>

      <section className="min-h-screen px-5 py-5 sm:px-8 sm:py-7 lg:px-12">
        <header className="mx-auto flex max-w-[520px] items-center justify-between">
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
        <div className="mx-auto w-full max-w-[520px] py-8 lg:py-10">
          <div className="mb-6 border-b border-zinc-800 pb-5 lg:hidden">
            <p className="text-xs text-zinc-500">
              {role === "HOUSEHOLD" ? "Household seller" : "Recycler buyer"} · Dhaka
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-300">{context.intro}</p>
          </div>
          <RegisterForm initialRole={initialRole} onRoleChange={setRole} />
          <p className="mt-5 text-center text-[11px] leading-5 text-zinc-600">
            By creating an account, you agree to EcoBid’s terms of service and privacy policy.
          </p>
        </div>
      </section>
    </main>
  );
}
