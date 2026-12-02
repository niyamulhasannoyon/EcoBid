"use client";

import { BadgeCheck, Bell, MapPin, Navigation, PackageSearch, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card } from "@/components/ui/card";

export default function RecyclerDashboardPage() {
  const { user } = useAuth();
  const profile = user?.recyclerProfile;
  const isPending = profile?.verificationStatus !== "VERIFIED";

  return (
    <main className="mx-auto max-w-7xl px-5 py-9 lg:px-8 lg:py-12">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.17em] text-emerald-300">Recycler dashboard</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Welcome, {user?.fullName.split(" ")[0] ?? "Recycler"}.</h1>
        <p className="mt-2 text-sm text-zinc-400">Manage your service area and find nearby recyclable materials.</p>
      </div>

      {isPending && (
        <div className="mt-7 flex flex-col gap-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.055] p-5 sm:flex-row sm:items-center sm:p-6">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-300/10 text-amber-200">
            <ShieldAlert size={20} />
          </span>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-amber-100">NID Verification Pending</h2>
            <p className="mt-1 text-xs leading-5 text-amber-100/60">Your NID is being reviewed. You can set up your service area now; bidding will unlock after verification.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-200/15 bg-amber-200/[0.07] px-3 py-1.5 text-[10px] font-semibold text-amber-100 sm:self-center"><ShieldCheck size={12} /> IN REVIEW</span>
        </div>
      )}

      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div><p className="text-sm text-zinc-400">Service area</p><p className="mt-2 text-xl font-semibold text-white">{user?.area ?? "Area not set"}</p></div>
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-300/[0.08] text-sky-200"><MapPin size={20} /></span>
          </div>
          <div className="mt-5 flex items-center gap-2 border-t border-white/[0.07] pt-4 text-xs text-zinc-500"><Navigation size={13} className="text-sky-300" /> Your registered pickup location</div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div><p className="text-sm text-zinc-400">Service radius</p><p className="mt-2 text-xl font-semibold text-white">{profile?.serviceRadiusKm ?? "—"} <span className="text-sm font-normal text-zinc-500">km</span></p></div>
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-300/[0.08] text-emerald-200"><Navigation size={19} /></span>
          </div>
          <div className="mt-5 flex items-center gap-2 border-t border-white/[0.07] pt-4 text-xs text-zinc-500"><BadgeCheck size={13} className="text-emerald-300" /> {profile?.businessName ?? "Business profile"} service coverage</div>
        </Card>
      </div>

      <Card className="mt-7 overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center">
          <div><h2 className="text-sm font-semibold text-white">Nearby waste feed</h2><p className="mt-1 text-xs text-zinc-500">Discover posts from households within your service radius.</p></div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] text-zinc-400"><Bell size={11} /> New posts appear here</span>
        </div>
        <div className="grid min-h-[280px] place-items-center p-8 text-center">
          <div>
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-zinc-500"><PackageSearch size={22} /></span>
            <h3 className="mt-4 text-sm font-semibold text-zinc-200">{isPending ? "Get verified to unlock bidding" : "No nearby posts yet"}</h3>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-zinc-500">
              {isPending
                ? "Once our team verifies your NID, you can browse local waste posts and submit competitive offers."
                : "We’ll show new household waste posts from your area here as soon as they’re available."}
            </p>
          </div>
        </div>
      </Card>
    </main>
  );
}
