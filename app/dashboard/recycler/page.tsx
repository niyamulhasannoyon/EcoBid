import { RecyclerDashboard } from "@/components/dashboard/recycler-dashboard";
import { RoleGuard } from "@/components/dashboard/role-guard";

export default function RecyclerDashboardPage() {
  return (
    <RoleGuard requiredRole="RECYCLER">
      <RecyclerDashboard />
    </RoleGuard>
  );
}
