"use client";

import {
  ArrowUpRight,
  FilePlus2,
  Inbox,
  PackageOpen,
  Plus,
  Recycle,
  Wallet,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function CreatePostPreview({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/80 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-preview-title"
        className="my-auto w-full max-w-lg p-5 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <FilePlus2 size={18} className="text-zinc-400" />
            <h2 id="post-preview-title" className="mt-4 text-lg font-semibold text-zinc-100">
              New waste listing
            </h2>
            <p className="mt-2 text-sm leading-5 text-zinc-400">
              Listing and live bids will be available in a later release.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-md p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X size={17} />
          </button>
        </div>
        <div className="mt-5 divide-y divide-zinc-800 rounded-md border border-zinc-800">
          {[
            ["Material", "Plastic, paper, metal, glass or e-waste"],
            ["Estimated weight", "Approximate quantity in kilograms"],
            ["Pickup details", "Address and preferred collection time"],
          ].map(([label, hint]) => (
            <div key={label} className="px-3 py-3">
              <p className="text-xs font-medium text-zinc-200">{label}</p>
              <p className="mt-1 text-xs text-zinc-500">{hint}</p>
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-5 w-full" onClick={onClose}>
          Close
        </Button>
      </Card>
    </div>
  );
}

export default function HouseholdDashboardPage() {
  const { user } = useAuth();
  const [showPreview, setShowPreview] = useState(false);
  const firstName = user?.fullName.split(" ")[0];

  const metrics = [
    { label: "Total recycled", value: "0", unit: "kg", note: "No completed pickups", icon: Recycle },
    { label: "Total earned", value: "৳0", unit: "", note: "No payments yet", icon: Wallet },
    { label: "Active posts", value: "0", unit: "", note: "No current listings", icon: PackageOpen },
  ];

  return (
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs text-zinc-500">Household dashboard</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">
            {firstName ? `${firstName}'s overview` : "Recycling overview"}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Review your listings, offers and completed collections.
          </p>
        </div>
        <Button onClick={() => setShowPreview(true)}>
          <Plus size={16} /> Create waste post
        </Button>
      </div>

      <section aria-label="Recycling summary" className="mt-7 grid gap-3 sm:grid-cols-3">
        {metrics.map(({ label, value, unit, note, icon: Icon }) => (
          <Card key={label} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-400">{label}</p>
                <p className="mt-3 font-mono text-2xl font-medium tabular-nums text-zinc-100">
                  {value}
                  {unit && <span className="ml-1 text-sm text-zinc-500">{unit}</span>}
                </p>
              </div>
              <Icon size={17} className="text-zinc-500" />
            </div>
            <p className="mt-4 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
              {note}
            </p>
          </Card>
        ))}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-4 sm:px-5">
            <div>
              <h2 className="text-sm font-medium text-zinc-100">Active waste posts</h2>
              <p className="mt-1 text-xs text-zinc-500">Your current listings</p>
            </div>
            <span className="font-mono text-xs tabular-nums text-zinc-500">0</span>
          </div>
          <div className="grid min-h-56 place-items-center px-5 py-9 text-center">
            <div>
              <Inbox size={20} className="mx-auto text-zinc-500" />
              <h3 className="mt-3 text-sm font-medium text-zinc-200">No active listings</h3>
              <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-zinc-500">
                Posted materials and pickup details will appear here.
              </p>
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 underline decoration-zinc-700 underline-offset-4 hover:text-white"
              >
                Create a post <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-zinc-800 px-4 py-4 sm:px-5">
            <h2 className="text-sm font-medium text-zinc-100">Incoming bids</h2>
            <p className="mt-1 text-xs text-zinc-500">Offers from nearby recyclers</p>
          </div>
          <div className="grid min-h-56 place-items-center px-5 py-9 text-center">
            <div>
              <Wallet size={20} className="mx-auto text-zinc-500" />
              <h3 className="mt-3 text-sm font-medium text-zinc-200">No bids yet</h3>
              <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-zinc-500">
                Offers will be listed here after a waste post is published.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {showPreview && <CreatePostPreview onClose={() => setShowPreview(false)} />}
    </main>
  );
}
