import { StyleSheet, Text, View } from "react-native";
import { DashboardHeader } from "../../components/dashboard-header";
import { useAuth } from "../../lib/auth-context";
import {
  Card,
  Eyebrow,
  Heading,
  InlineAlert,
  Paragraph,
  Screen,
  mono,
  palette,
} from "../../components/ui";

export default function RecyclerDashboardScreen() {
  const { user } = useAuth();
  const profile = user?.recyclerProfile;
  const firstName = user?.fullName.split(" ")[0];
  const isPending = profile?.verificationStatus !== "VERIFIED";

  return (
    <Screen>
      <DashboardHeader />
      <View style={styles.titleBlock}>
        <Eyebrow>Recycler dashboard</Eyebrow>
        <Heading style={styles.title}>
          {firstName ? `${firstName}'s business` : "Business overview"}
        </Heading>
        <Paragraph>Manage your service area and review nearby listings.</Paragraph>
      </View>

      {isPending ? (
        <InlineAlert tone="warning">
          NID verification pending. Your details are under review; bidding will be
          available after approval.
        </InlineAlert>
      ) : null}

      <View style={styles.details}>
        <Card style={styles.detailCard}>
          <Text style={styles.detailLabel}>Service area</Text>
          <Text style={styles.detailValue}>{user?.area ?? "Area not set"}</Text>
          <Text style={styles.detailNote}>Registered business location</Text>
        </Card>
        <Card style={styles.detailCard}>
          <Text style={styles.detailLabel}>Service radius</Text>
          <Text style={styles.detailValue}>
            <Text style={styles.radius}>
              {profile?.serviceRadiusKm ?? "—"}
            </Text>
            <Text style={styles.radiusUnit}> km</Text>
          </Text>
          <Text style={styles.detailNote}>
            {profile?.businessName ?? "Business profile"}
          </Text>
        </Card>
      </View>

      <Card style={styles.feedCard}>
        <View style={styles.feedHeader}>
          <View style={styles.feedTitleGroup}>
            <Text style={styles.feedTitle}>Nearby waste listings</Text>
            <Text style={styles.feedSubtitle}>
              Household posts within your service radius
            </Text>
          </View>
          <Text style={styles.feedCount}>0</Text>
        </View>
        <View style={styles.empty}>
          <Text style={styles.emptyMark}>—</Text>
          <Text style={styles.emptyTitle}>
            {isPending ? "Verification is required to bid" : "No nearby listings"}
          </Text>
          <Text style={styles.emptyText}>
            {isPending
              ? "You can review your service details while your NID is being checked."
              : "Listings from households in your area will appear here."}
          </Text>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: { gap: 9, paddingTop: 6 },
  title: { fontSize: 25, lineHeight: 31 },
  details: { flexDirection: "row", gap: 9 },
  detailCard: { flex: 1, minHeight: 122, padding: 13, gap: 8 },
  detailLabel: { color: palette.muted, fontSize: 10 },
  detailValue: { color: palette.primary, fontSize: 14, fontWeight: "600" },
  detailNote: { color: palette.muted, fontSize: 9, lineHeight: 14, marginTop: "auto" },
  radius: { fontFamily: mono, fontSize: 18, fontWeight: "400" },
  radiusUnit: { color: palette.muted, fontFamily: mono, fontSize: 11 },
  feedCard: { padding: 0, overflow: "hidden" },
  feedHeader: {
    minHeight: 66,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  feedTitleGroup: { flex: 1, gap: 5 },
  feedTitle: { color: palette.primary, fontSize: 13, fontWeight: "600" },
  feedSubtitle: { color: palette.muted, fontSize: 10 },
  feedCount: { color: palette.muted, fontFamily: mono, fontSize: 11 },
  empty: { minHeight: 190, alignItems: "center", justifyContent: "center", padding: 18, gap: 9 },
  emptyMark: { color: palette.muted, fontFamily: mono, fontSize: 20 },
  emptyTitle: { color: palette.primary, fontSize: 12, fontWeight: "600", textAlign: "center" },
  emptyText: { color: palette.muted, fontSize: 10, lineHeight: 16, textAlign: "center" },
});
