"use client";

import {
  ArrowUpRight,
  BadgeCheck,
  MapPin,
  PackageOpen,
  Recycle,
  ShieldAlert,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { UserRole } from "@/types/auth";

function PreviewDialog({
  role,
  onClose,
}: {
  role: UserRole;
  onClose: () => void;
}) {
  const isHousehold = role === "HOUSEHOLD";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-preview-title"
        className="my-auto w-full max-w-2xl overflow-hidden border-white/15 bg-[#0d171a]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] p-5 sm:p-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
              Dashboard preview
            </p>
            <h2
              id="dashboard-preview-title"
              className="mt-1 text-xl font-semibold text-white"
            >
              {isHousehold ? "Household seller" : "Recycler buyer"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard preview"
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {isHousehold ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: "Total recycled", value: "0 kg", icon: Recycle },
                  { label: "Total earned", value: "৳ 0", icon: Wallet },
                  { label: "Active posts", value: "0", icon: PackageOpen },
                ].map(({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
                  >
                    <Icon size={17} className="text-emerald-300" />
                    <p className="mt-3 text-xs text-zinc-400">{label}</p>
                    <p className="mt-1 text-lg font-semibold text-white">{value}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-dashed border-white/10 bg-black/10 px-4 py-6 text-center">
                <p className="text-sm font-medium text-white">Your waste posts will appear here</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Compare local recycler offers and choose what works for you.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] p-4">
                <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber-200" />
                <div>
                  <p className="text-sm font-semibold text-amber-100">NID verification pending</p>
                  <p className="mt-1 text-xs leading-5 text-amber-100/60">
                    Bidding opens after your recycler profile is reviewed.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <MapPin size={17} className="text-sky-300" />
                  <p className="mt-3 text-xs text-zinc-400">Service area</p>
                  <p className="mt-1 text-sm font-semibold text-white">Your neighborhood</p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <BadgeCheck size={17} className="text-emerald-300" />
                  <p className="mt-3 text-xs text-zinc-400">Nearby waste feed</p>
                  <p className="mt-1 text-sm font-semibold text-white">Local posts & bids</p>
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              Close preview
            </Button>
            <Link href={`/register?role=${role}`} onClick={onClose}>
              <Button className="w-full sm:w-auto">
                Create {isHousehold ? "household" : "recycler"} account
                <ArrowUpRight size={15} />
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function DashboardPreview() {
  const [role, setRole] = useState<UserRole | null>(null);

  return (
    <>
      <div className="mt-6 flex flex-col items-center gap-x-3 gap-y-2 text-xs text-zinc-500 sm:flex-row sm:justify-center">
        <span className="font-medium text-zinc-400">Want a quick look?</span>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setRole("HOUSEHOLD")}
            className="rounded-full border border-white/[0.09] px-3 py-1.5 transition hover:border-emerald-300/30 hover:bg-emerald-300/[0.05] hover:text-emerald-100"
          >
            Preview household dashboard
          </button>
          <button
            type="button"
            onClick={() => setRole("RECYCLER")}
            className="rounded-full border border-white/[0.09] px-3 py-1.5 transition hover:border-emerald-300/30 hover:bg-emerald-300/[0.05] hover:text-emerald-100"
          >
            Preview recycler dashboard
          </button>
        </div>
      </div>
      {role && <PreviewDialog role={role} onClose={() => setRole(null)} />}
    </>
  );
}
