"use client";

import { LoaderCircle, LogOut, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Brand } from "@/components/site/brand";
import { Button } from "@/components/ui/button";

export function DashboardNav() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onLogout = async () => {
    setBusy(true);
    setError("");
    try {
      await logout();
      router.push("/");
      router.refresh();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Unable to sign out.");
      setBusy(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#09090b]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
        <Brand compact />
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-white">{user?.fullName ?? "Your account"}</p>
            <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-zinc-500"><MapPin size={10} />{user?.area ?? "Bangladesh"}</p>
          </div>
          <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-emerald-200">
            {user?.role === "RECYCLER" ? "RECYCLER" : "HOUSEHOLD"}
          </span>
          <Button size="small" variant="secondary" onClick={onLogout} disabled={busy}>
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : <LogOut size={15} />}
            <span className="hidden sm:inline">{busy ? "Signing out" : "Log out"}</span>
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="border-t border-rose-400/15 bg-rose-400/[0.06] px-5 py-2 text-center text-xs text-rose-200">{error}</p>}
    </header>
  );
}
