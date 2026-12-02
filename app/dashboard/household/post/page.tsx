import { CreatePostScreen } from "@/components/dashboard/create-post-screen";
import { RoleGuard } from "@/components/dashboard/role-guard";

export default function HouseholdCreatePostPage() {
  return (
    <RoleGuard requiredRole="HOUSEHOLD">
      <CreatePostScreen />
    </RoleGuard>
  );
}
