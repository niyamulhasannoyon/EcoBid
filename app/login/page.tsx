import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/site/brand";
import { getDashboardPathForRole } from "@/lib/geo";
import { getAuthenticatedServerUser } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getAuthenticatedServerUser();
  if (user) {
    redirect(getDashboardPathForRole(user.role));
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-ledger-canvas md:border-x md:border-ledger-border">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-ledger-border bg-ledger-surface/95 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm">
        <Link
          href="/"
          aria-label="Back to welcome"
          className="flex h-12 w-12 items-center justify-center rounded-xl text-ledger-secondary transition active:scale-[0.98] hover:bg-ledger-recessed hover:text-ledger-ink"
        >
          <ArrowLeft size={20} />
        </Link>
        <Brand compact />
        <div className="w-12" aria-hidden="true" />
      </header>

      <div className="flex flex-1 flex-col justify-center px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom,0px))]">
        <LoginForm />
      </div>
    </main>
  );
}
