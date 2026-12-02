import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { Stack, router, useSegments } from "expo-router";
import { AuthProvider, useAuth } from "../lib/auth-context";
import { palette } from "../components/ui";

function NavigationGuard() {
  const { user, loading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const firstSegment = segments[0];
    const dashboardRole = segments[1];
    const inDashboard = firstSegment === "dashboard";
    const inAuth = firstSegment === "login" || firstSegment === "register";

    if (inDashboard && !user) {
      router.replace("/login");
      return;
    }
    if (inDashboard && user) {
      const roleRoute = user.role === "HOUSEHOLD" ? "household" : "recycler";
      if (dashboardRole !== roleRoute) {
        router.replace(`/dashboard/${roleRoute}`);
      }
      return;
    }
    if (inAuth && user) {
      router.replace(
        user.role === "HOUSEHOLD"
          ? "/dashboard/household"
          : "/dashboard/recycler",
      );
    }
  }, [loading, segments, user]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.background },
          animation: "slide_from_right",
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <NavigationGuard />
    </AuthProvider>
  );
}
