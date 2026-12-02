import { RegisterLayout } from "@/components/auth/register-layout";
import type { UserRole } from "@/types/auth";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const params = await searchParams;
  const initialRole: UserRole = params.role === "RECYCLER" ? "RECYCLER" : "HOUSEHOLD";

  return <RegisterLayout initialRole={initialRole} />;
}
