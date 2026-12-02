import { HouseholdPostDetail } from "@/components/dashboard/household-post-detail";
import { RoleGuard } from "@/components/dashboard/role-guard";

export default async function HouseholdPostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RoleGuard requiredRole="HOUSEHOLD">
      <HouseholdPostDetail postId={id} />
    </RoleGuard>
  );
}
