import { CollectorDashboard } from "@/components/dashboard/collector-dashboard";
import { RoleGuard } from "@/components/dashboard/role-guard";

export default function CollectorDashboardPage() {
  return (
    <RoleGuard requiredRole="COLLECTOR">
      <CollectorDashboard />
    </RoleGuard>
  );
}
