import { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { DashboardHeader } from "../../components/dashboard-header";
import { useAuth } from "../../lib/auth-context";
import {
  ActionButton,
  Card,
  Eyebrow,
  Heading,
  Paragraph,
  Screen,
  mono,
  palette,
} from "../../components/ui";

const metrics = [
  { label: "Total recycled", value: "0", unit: "kg", note: "No completed pickups" },
  { label: "Total earned", value: "৳0", unit: "", note: "No payments yet" },
  { label: "Active posts", value: "0", unit: "", note: "No current listings" },
];

function CreatePostPreview({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      animationType="fade"
      transparent
      visible
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalBackdrop}>
        <View accessibilityRole="dialog" style={styles.modalCard}>
          <View style={styles.modalTitleRow}>
            <View style={styles.modalHeading}>
              <Eyebrow>Listing preview</Eyebrow>
              <Heading style={styles.modalTitle}>New waste listing</Heading>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              hitSlop={10}
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <Paragraph>
            Listing and live bids will be available in a later release.
          </Paragraph>
          <View style={styles.previewRows}>
            {[
              ["Material", "Plastic, paper, metal, glass or e-waste"],
              ["Estimated weight", "Approximate quantity in kilograms"],
              ["Pickup details", "Address and preferred collection time"],
            ].map(([label, hint]) => (
              <View key={label} style={styles.previewRow}>
                <Text style={styles.previewLabel}>{label}</Text>
                <Text style={styles.previewHint}>{hint}</Text>
              </View>
            ))}
          </View>
          <ActionButton title="Close" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

export default function HouseholdDashboardScreen() {
  const { user } = useAuth();
  const [showPreview, setShowPreview] = useState(false);
  const firstName = user?.fullName.split(" ")[0];

  return (
    <Screen>
      <DashboardHeader />
      <View style={styles.pageTitle}>
        <Eyebrow>Household dashboard</Eyebrow>
        <Heading style={styles.title}>
          {firstName ? `${firstName}'s overview` : "Recycling overview"}
        </Heading>
        <Paragraph>Review your listings, offers and completed collections.</Paragraph>
      </View>

      <View style={styles.metrics}>
        {metrics.map((metric) => (
          <Card key={metric.label} style={styles.metricCard}>
            <Text style={styles.metricLabel}>{metric.label}</Text>
            <Text style={styles.metricValue}>
              {metric.value}
              {metric.unit ? <Text style={styles.metricUnit}> {metric.unit}</Text> : null}
            </Text>
            <Text style={styles.metricNote}>{metric.note}</Text>
          </Card>
        ))}
      </View>

      <ActionButton
        title="+  Create waste post"
        onPress={() => setShowPreview(true)}
      />

      <Card style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Active waste posts</Text>
            <Text style={styles.cardSubtitle}>Your current listings</Text>
          </View>
          <Text style={styles.count}>0</Text>
        </View>
        <View style={styles.empty}>
          <Text style={styles.emptyMark}>—</Text>
          <Text style={styles.emptyTitle}>No active listings</Text>
          <Text style={styles.emptyText}>
            Posted materials and pickup details will appear here.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowPreview(true)}
          >
            <Text style={styles.emptyAction}>Create a post →</Text>
          </Pressable>
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Incoming bids</Text>
            <Text style={styles.cardSubtitle}>Offers from nearby recyclers</Text>
          </View>
        </View>
        <View style={styles.empty}>
          <Text style={styles.emptyMark}>—</Text>
          <Text style={styles.emptyTitle}>No bids yet</Text>
          <Text style={styles.emptyText}>
            Offers will show here after a waste post is published.
          </Text>
        </View>
      </Card>

      {showPreview ? (
        <CreatePostPreview onClose={() => setShowPreview(false)} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageTitle: { gap: 9, paddingTop: 6 },
  title: { fontSize: 25, lineHeight: 31 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  metricCard: { flexGrow: 1, flexBasis: "30%", minWidth: 96, padding: 12, gap: 8 },
  metricLabel: { color: palette.secondary, fontSize: 10 },
  metricValue: { color: palette.primary, fontFamily: mono, fontSize: 18 },
  metricUnit: { color: palette.muted, fontSize: 11 },
  metricNote: { color: palette.muted, fontSize: 9, lineHeight: 13 },
  sectionCard: { padding: 0, overflow: "hidden" },
  cardHeader: {
    minHeight: 64,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { color: palette.primary, fontSize: 13, fontWeight: "600" },
  cardSubtitle: { color: palette.muted, fontSize: 10, marginTop: 4 },
  count: { color: palette.muted, fontFamily: mono, fontSize: 11 },
  empty: { minHeight: 155, alignItems: "center", justifyContent: "center", padding: 18, gap: 8 },
  emptyMark: { color: palette.muted, fontFamily: mono, fontSize: 20 },
  emptyTitle: { color: palette.primary, fontSize: 12, fontWeight: "600" },
  emptyText: { color: palette.muted, fontSize: 10, lineHeight: 16, textAlign: "center" },
  emptyAction: {
    color: palette.secondary,
    fontSize: 10,
    textDecorationLine: "underline",
    marginTop: 3,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.82)",
  },
  modalCard: {
    gap: 16,
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    padding: 20,
    backgroundColor: palette.panel,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
  },
  modalTitleRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  modalHeading: { gap: 7 },
  modalTitle: { fontSize: 20, lineHeight: 25 },
  closeButton: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
  closeText: { color: palette.secondary, fontSize: 25, lineHeight: 26 },
  previewRows: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 8,
    overflow: "hidden",
  },
  previewRow: {
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
  },
  previewLabel: { color: palette.primary, fontSize: 11, fontWeight: "600" },
  previewHint: { color: palette.muted, fontSize: 10, lineHeight: 15 },
});
