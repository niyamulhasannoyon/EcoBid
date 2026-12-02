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
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/80 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-preview-title"
        className="my-auto w-full max-w-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 p-4 sm:p-5">
          <div>
            <p className="text-xs text-zinc-500">Dashboard preview</p>
            <h2
              id="dashboard-preview-title"
              className="mt-1 text-lg font-semibold text-zinc-100"
            >
              {isHousehold ? "Household seller" : "Recycler buyer"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard preview"
            className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X size={17} />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {isHousehold ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: "Total recycled", value: "0 kg", icon: Recycle },
                  { label: "Total earned", value: "৳0", icon: Wallet },
                  { label: "Active posts", value: "0", icon: PackageOpen },
                ].map(({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className="rounded-md border border-zinc-800 bg-[#09090B] p-3"
                  >
                    <Icon size={16} className="text-zinc-500" />
                    <p className="mt-3 text-xs text-zinc-500">{label}</p>
                    <p className="mt-1 font-mono text-sm tabular-nums text-zinc-100">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
              <div className="rounded-md border border-dashed border-zinc-800 px-4 py-6 text-center">
                <p className="text-sm font-medium text-zinc-200">No active waste posts</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Posted materials and recycler offers will appear here.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3 rounded-md border border-zinc-800 border-l-2 border-l-amber-500 bg-[#09090B] p-3">
                <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-zinc-100">NID verification pending</p>
                  <p className="mt-1 text-xs leading-5 text-zinc-500">
                    Bidding is available after your recycler details are reviewed.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-zinc-800 bg-[#09090B] p-3">
                  <MapPin size={16} className="text-zinc-500" />
                  <p className="mt-3 text-xs text-zinc-500">Service area</p>
                  <p className="mt-1 text-sm text-zinc-200">Your registered area</p>
                </div>
                <div className="rounded-md border border-zinc-800 bg-[#09090B] p-3">
                  <BadgeCheck size={16} className="text-zinc-500" />
                  <p className="mt-3 text-xs text-zinc-500">Nearby listings</p>
                  <p className="mt-1 text-sm text-zinc-200">Household posts</p>
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-md border border-zinc-800 bg-[#111113] px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-900"
            >
              Close preview
            </button>
            <Link
              href={`/register?role=${role}`}
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-emerald-500 bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
            >
              Create {isHousehold ? "household" : "recycler"} account
              <ArrowUpRight size={14} />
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
        <span className="font-medium text-zinc-400">Preview dashboard</span>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setRole("HOUSEHOLD")}
            className="rounded-md border border-zinc-800 px-3 py-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100"
          >
            Household
          </button>
          <button
            type="button"
            onClick={() => setRole("RECYCLER")}
            className="rounded-md border border-zinc-800 px-3 py-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100"
          >
            Recycler
          </button>
        </div>
      </div>
      {role && <PreviewDialog role={role} onClose={() => setRole(null)} />}
    </>
  );
}
