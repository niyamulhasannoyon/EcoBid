"use client";

import { ArrowUpRight, FilePlus2, Inbox, PackageOpen, Plus, Recycle, Sparkles, Wallet } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/components/auth/auth-provider";

function CreatePostPreview({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <Card role="dialog" aria-modal="true" aria-labelledby="post-preview-title" className="w-full max-w-lg p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-400/[0.09] text-emerald-300"><FilePlus2 size={20} /></span>
            <h2 id="post-preview-title" className="mt-4 text-xl font-semibold text-white">Create a waste post</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Waste posting and live bids are coming in Phase 2. Here’s what you’ll be able to add.</p>
          </div>
          <button onClick={onClose} aria-label="Close preview" className="rounded-lg px-2 py-1 text-zinc-500 hover:bg-white/5 hover:text-white">✕</button>
        </div>
        <div className="mt-6 space-y-3">
          {[
            ["Material type", "Plastic, paper, metal, glass or e-waste"],
            ["Estimated quantity", "Approximate weight in kilograms"],
            ["Pickup details", "Your preferred time and address"],
          ].map(([label, hint]) => (
            <div key={label} className="rounded-xl border border-white/[0.08] bg-black/20 px-4 py-3">
              <p className="text-sm font-medium text-zinc-200">{label}</p>
              <p className="mt-1 text-xs text-zinc-500">{hint}</p>
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-6 w-full" onClick={onClose}>Got it</Button>
      </Card>
    </div>
  );
}

export default function HouseholdDashboardPage() {
  const { user } = useAuth();
  const [showPreview, setShowPreview] = useState(false);

  return (
    <main className="mx-auto max-w-7xl px-5 py-9 lg:px-8 lg:py-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-emerald-300">Household dashboard</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Good to see you, {user?.fullName.split(" ")[0] ?? "there"}.</h1>
          <p className="mt-2 text-sm text-zinc-400">Your recycling activity and offers, all in one place.</p>
        </div>
        <Button onClick={() => setShowPreview(true)}><Plus size={17} /> Create Waste Post</Button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total recycled", value: "0 kg", sub: "Your positive impact", icon: Recycle, tone: "text-emerald-300", progress: "No pickups yet" },
          { label: "Total earned", value: "৳ 0", sub: "Paid out to you", icon: Wallet, tone: "text-amber-300", progress: "Start with a waste post" },
          { label: "Active posts", value: "0", sub: "Waiting for recycler bids", icon: PackageOpen, tone: "text-sky-300", progress: "No active posts right now" },
        ].map(({ label, value, sub, icon: Icon, tone, progress }) => (
          <Card key={label} className="p-5">
            <div className="flex items-start justify-between">
              <div><p className="text-sm text-zinc-400">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</p></div>
              <span className={`grid h-10 w-10 place-items-center rounded-xl bg-white/[0.04] ${tone}`}><Icon size={19} /></span>
            </div>
            <div className="mt-5 border-t border-white/[0.07] pt-3">
              <p className="text-xs text-zinc-500">{sub}</p>
              <p className="mt-1 text-[11px] text-zinc-600">{progress}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
            <div><h2 className="text-sm font-semibold text-white">Your active posts</h2><p className="mt-1 text-xs text-zinc-500">Manage listings and track offers</p></div>
            <span className="rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] text-zinc-400">0 posts</span>
          </div>
          <div className="grid min-h-[250px] place-items-center p-8 text-center">
            <div>
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-zinc-500"><Inbox size={21} /></span>
              <h3 className="mt-4 text-sm font-semibold text-zinc-200">Nothing listed yet</h3>
              <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-zinc-500">When you post recyclables, nearby recyclers and their bids will show up here.</p>
              <button onClick={() => setShowPreview(true)} className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200">Create your first post <ArrowUpRight size={13} /></button>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2"><Sparkles size={16} className="text-emerald-300" /><h2 className="text-sm font-semibold text-white">How bids work</h2></div>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Local recyclers compete to offer you a better price per kilogram.</p>
          <div className="mt-5 space-y-4">
            {["Post materials and estimated weight", "Compare recycler price and rating", "Accept the offer that works for you"].map((line, index) => (
              <div key={line} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] text-[10px] font-semibold text-emerald-200">{index + 1}</span>
                <p className="pt-1 text-xs leading-5 text-zinc-400">{line}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-xl border border-white/[0.07] bg-black/20 p-3.5">
            <p className="text-[11px] leading-5 text-zinc-500">Phase 2 will bring live waste posts, incoming bids, and collection tracking.</p>
          </div>
        </Card>
      </div>
      {showPreview && <CreatePostPreview onClose={() => setShowPreview(false)} />}
    </main>
  );
}
