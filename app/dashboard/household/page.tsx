import { HouseholdDashboard } from "@/components/dashboard/household-dashboard";
import { RoleGuard } from "@/components/dashboard/role-guard";

export default function HouseholdDashboardPage() {
  return (
    <RoleGuard requiredRole="HOUSEHOLD">
      <HouseholdDashboard />
    </RoleGuard>
  );
}
