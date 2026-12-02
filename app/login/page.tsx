import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/site/brand";
import { getDashboardPathForRole } from "@/lib/geo";
import { getAuthenticatedServerUser } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ admin?: string }>;
}) {
  const user = await getAuthenticatedServerUser();
  if (user) {
    redirect(getDashboardPathForRole(user.role));
  }

  const params = await searchParams;
  const showAdminAccess = params.admin === "1";

  return (
    <div className="min-h-[100dvh] bg-ledger-canvas md:flex md:items-center md:justify-center md:bg-ledger-recessed md:px-4 md:py-6">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-ledger-canvas px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] max-md:rounded-none max-md:border-0 md:min-h-0 md:rounded-2xl md:border md:border-ledger-border md:p-6">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Back to welcome"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink active:scale-[0.98]"
          >
            <ArrowLeft size={20} />
          </Link>
          <Brand compact />
          <div className="w-11" aria-hidden="true" />
        </header>

        <div className="my-auto py-8 md:py-6">
          <LoginForm showAdminAccess={showAdminAccess} />
        </div>
      </main>
    </div>
  );
}
