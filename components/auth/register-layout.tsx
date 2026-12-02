"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { RegisterForm } from "@/components/auth/register-form";
import { Brand } from "@/components/site/brand";
import { getDashboardPathForRole } from "@/lib/geo";

export function RegisterLayout({
  initialRole,
}: {
  initialRole: "HOUSEHOLD" | "RECYCLER";
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [loading, user, router]);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-[#09090B] md:border-x md:border-[#27272A]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#27272A] bg-[#09090B] px-3 pt-[env(safe-area-inset-top,0px)]">
        <Link
          href="/"
          aria-label="Back to welcome"
          className="flex h-12 w-12 items-center justify-center rounded-xl text-[#A1A1AA] transition active:scale-[0.98] hover:bg-[#121215] hover:text-[#FAFAFA]"
        >
          <ArrowLeft size={20} />
        </Link>
        <Brand compact />
        <div className="w-12" aria-hidden="true" />
      </header>

      <div className="flex-1 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom,0px))]">
        <RegisterForm initialRole={initialRole} />
      </div>
    </main>
  );
}
