"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Brand } from "@/components/site/brand";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { getDashboardPathForRole } from "@/lib/geo";
import type { WasteCategory } from "@/types/marketplace";

interface RateRow {
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}

export function WelcomeScreen({ rates }: { rates: RateRow[] }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, router]);

  if (loading || user) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center bg-[#09090B] px-5 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] md:border-x md:border-[#27272A]">
        <Brand />
        <p className="mt-3 text-xs text-[#A1A1AA]">Loading EcoBid...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between bg-[#09090B] px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] md:border-x md:border-[#27272A]">
      <header className="flex items-center justify-between py-2">
        <Brand />
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#121215] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA]">
          <MapPin size={12} className="text-[#10B981]" />
          Bangladesh
        </span>
      </header>

      <section className="my-auto py-6">
        <h1 className="text-[28px] font-semibold leading-[1.15] tracking-tight text-[#FAFAFA]">
          Sell recyclables at transparent local ৳/kg rates.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#A1A1AA]">
          List sorted household waste, compare bids from NID-verified buyers, and confirm pickup with a 4-digit OTP.
        </p>

        <div className="mt-6 overflow-hidden rounded-xl border border-[#27272A] bg-[#121215]">
          <div className="flex items-center justify-between border-b border-[#27272A] px-3.5 py-2.5">
            <span className="text-xs font-medium text-[#FAFAFA]">
              Daily Reference Rates
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
              BDT / kg
            </span>
          </div>
          <div className="divide-y divide-[#27272A]">
            {rates.map((rate) => {
              const meta = WASTE_CATEGORY_META[rate.category];
              return (
                <div
                  key={rate.category}
                  className="flex items-center justify-between px-3.5 py-2.5"
                >
                  <span className="text-xs text-[#FAFAFA]">{meta.label}</span>
                  <span className="font-mono text-xs font-medium tabular-nums text-[#10B981]">
                    ৳{rate.minPriceBdt}–{rate.maxPriceBdt}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="space-y-2.5">
        <Link
          href="/register"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#10B981] bg-[#10B981] px-4 text-sm font-semibold text-[#09090B] transition active:scale-[0.98] hover:bg-[#0ea572]"
        >
          Create Account <ArrowRight size={16} />
        </Link>
        <Link
          href="/login"
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#27272A] bg-[#121215] px-4 text-sm font-medium text-[#FAFAFA] transition active:scale-[0.98] hover:bg-[#1A1A1F]"
        >
          Sign In
        </Link>
      </footer>
    </main>
  );
}
