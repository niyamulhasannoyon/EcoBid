import { redirect } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { LoginForm } from "@/components/auth/login-form";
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
    <AuthSplitLayout mode="login">
      <LoginForm showAdminAccess={showAdminAccess} />
    </AuthSplitLayout>
  );
}
