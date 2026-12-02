"use client";

import {
  BadgeCheck,
  Bell,
  MapPin,
  Navigation,
  PackageSearch,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card } from "@/components/ui/card";

export default function RecyclerDashboardPage() {
  const { user } = useAuth();
  const profile = user?.recyclerProfile;
  const firstName = user?.fullName.split(" ")[0];
  const isPending = profile?.verificationStatus !== "VERIFIED";

  return (
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
      <header>
        <p className="text-xs text-zinc-500">Recycler dashboard</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">
          {firstName ? `${firstName}'s business` : "Business overview"}
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Manage your service area and review nearby listings.
        </p>
      </header>

      {isPending && (
        <section
          aria-label="NID verification status"
          className="mt-6 flex flex-col gap-3 rounded-md border border-zinc-800 border-l-2 border-l-amber-500 bg-[#111113] p-4 sm:flex-row sm:items-center"
        >
          <ShieldAlert size={17} className="shrink-0 text-amber-400" />
          <div className="flex-1">
            <h2 className="text-sm font-medium text-zinc-100">
              NID verification pending
            </h2>
            <p className="mt-1 text-xs leading-5 text-zinc-400">
              Your details are under review. Bidding will be available after approval.
            </p>
          </div>
          <span className="self-start font-mono text-[10px] tabular-nums text-amber-400 sm:self-center">
            IN REVIEW
          </span>
        </section>
      )}

      <section aria-label="Service details" className="mt-5 grid gap-3 sm:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-500">Service area</p>
              <p className="mt-2 text-base font-medium text-zinc-100">
                {user?.area ?? "Area not set"}
              </p>
            </div>
            <MapPin size={17} className="text-zinc-500" />
          </div>
          <p className="mt-4 flex items-center gap-2 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
            <Navigation size={13} /> Registered business location
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-500">Service radius</p>
              <p className="mt-2 font-mono text-base tabular-nums text-zinc-100">
                {profile?.serviceRadiusKm ?? "—"}
                <span className="ml-1 text-xs text-zinc-500">km</span>
              </p>
            </div>
            <Navigation size={17} className="text-zinc-500" />
          </div>
          <p className="mt-4 flex items-center gap-2 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
            <BadgeCheck size={13} />
            {profile?.businessName ?? "Business profile"}
          </p>
        </Card>
      </section>

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div>
            <h2 className="text-sm font-medium text-zinc-100">Nearby waste listings</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Household posts within your service radius
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start text-[11px] text-zinc-500">
            <Bell size={13} /> New listings appear here
          </span>
        </div>
        <div className="grid min-h-60 place-items-center px-5 py-10 text-center">
          <div>
            <PackageSearch size={20} className="mx-auto text-zinc-500" />
            <h3 className="mt-3 text-sm font-medium text-zinc-200">
              {isPending ? "Verification is required to bid" : "No nearby listings"}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-zinc-500">
              {isPending
                ? "You can review your service details while your NID is being checked."
                : "Listings from households in your area will appear here."}
            </p>
          </div>
        </div>
      </Card>
    </main>
  );
}
