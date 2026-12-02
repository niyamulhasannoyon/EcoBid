import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../lib/auth-context";
import {
  ActionButton,
  Brand,
  InlineAlert,
  palette,
} from "./ui";

export function DashboardHeader() {
  const { user, logout, authError } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function signOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to sign out right now.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            router.replace(
              user?.role === "HOUSEHOLD"
                ? "/dashboard/household"
                : "/dashboard/recycler",
            )
          }
        >
          <Brand compact />
        </Pressable>
        <View style={styles.account}>
          <View style={styles.accountCopy}>
            <Text numberOfLines={1} style={styles.name}>
              {user?.fullName ?? "EcoBid account"}
            </Text>
            <Text style={styles.role}>
              {user?.role === "RECYCLER" ? "RECYCLER BUYER" : "HOUSEHOLD SELLER"}
            </Text>
          </View>
          <ActionButton
            title={loggingOut ? "…" : "Sign out"}
            variant="secondary"
            onPress={signOut}
            loading={loggingOut}
            style={styles.signOut}
          />
        </View>
      </View>
      {logoutError || authError ? (
        <InlineAlert>{logoutError || authError}</InlineAlert>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, marginBottom: 8 },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    minHeight: 40,
  },
  account: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  accountCopy: { alignItems: "flex-end", flexShrink: 1, gap: 3 },
  name: { color: palette.primary, fontSize: 11, fontWeight: "600", maxWidth: 130 },
  role: { color: palette.muted, fontSize: 8, letterSpacing: 0.6 },
  signOut: { minHeight: 34, paddingHorizontal: 10 },
});
