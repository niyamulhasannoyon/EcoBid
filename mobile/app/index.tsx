import { Link, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../lib/auth-context";
import {
  ActionButton,
  Brand,
  Card,
  Eyebrow,
  Hairline,
  Heading,
  InlineAlert,
  Paragraph,
  Screen,
  mono,
  palette,
} from "../components/ui";

const rates = [
  ["PET plastic", "৳35–45"],
  ["Paper & cardboard", "৳12–25"],
  ["Iron & metal", "৳35–80"],
  ["Glass", "৳5–12"],
  ["E-waste", "৳80–450"],
];

const steps = [
  ["01", "Post materials", "List sorted recyclables and an estimated weight."],
  ["02", "Compare bids", "Nearby recyclers make clear offers per kilogram."],
  ["03", "Choose an offer", "Confirm the price and pickup time."],
  ["04", "Weigh on-site", "Check the final weight together and confirm by OTP."],
  ["05", "Get paid", "Complete collection and leave a rating."],
];

export default function LandingScreen() {
  const { authError } = useAuth();

  return (
    <Screen>
      <View style={styles.nav}>
        <Brand />
        <Link href="/login" asChild>
          <Pressable accessibilityRole="link" hitSlop={10}>
            <Text style={styles.navLink}>Sign in</Text>
          </Pressable>
        </Link>
      </View>

      {authError ? <InlineAlert tone="info">{authError}</InlineAlert> : null}

      <View style={styles.hero}>
        <Eyebrow>Dhaka and nearby areas</Eyebrow>
        <Heading style={styles.heroTitle}>
          Sell household recyclables at a clear local price.
        </Heading>
        <Paragraph>
          List sorted materials, compare nearby recycler offers in ৳/kg, and
          arrange a pickup at your address.
        </Paragraph>
        <View style={styles.heroActions}>
          <Link
            href={{ pathname: "/register", params: { role: "HOUSEHOLD" } }}
            asChild
          >
            <Pressable accessibilityRole="button" style={styles.primaryAction}>
              <Text style={styles.primaryActionText}>Sell recyclables</Text>
              <Text style={styles.primaryArrow}>→</Text>
            </Pressable>
          </Link>
          <Link
            href={{ pathname: "/register", params: { role: "RECYCLER" } }}
            asChild
          >
            <Pressable accessibilityRole="button" style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>Register as a recycler</Text>
            </Pressable>
          </Link>
        </View>
        <View style={styles.trustLine}>
          <Text style={styles.trustItem}>No listing fee</Text>
          <Text style={styles.bullet}>·</Text>
          <Text style={styles.trustItem}>Buyer NID review</Text>
          <Text style={styles.bullet}>·</Text>
          <Text style={styles.trustItem}>On-site weighing</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View>
            <Eyebrow>Reference market rates</Eyebrow>
            <Heading style={styles.sectionTitle}>
              Check the going range before you sell.
            </Heading>
          </View>
          <Paragraph style={styles.rateDisclaimer}>
            Sample prices · BDT / kg
          </Paragraph>
        </View>
        <Card style={styles.ratesCard}>
          {rates.map(([material, price], index) => (
            <View key={material}>
              {index > 0 ? <Hairline /> : null}
              <View style={styles.rateRow}>
                <Text style={styles.material}>{material}</Text>
                <Text style={styles.price}>{price}</Text>
              </View>
            </View>
          ))}
        </Card>
        <Paragraph style={styles.note}>
          Rates vary by grade, quantity, and location.
        </Paragraph>
      </View>

      <View style={styles.section}>
        <Eyebrow>Collection process</Eyebrow>
        <Heading style={styles.sectionTitle}>Five steps from listing to pickup.</Heading>
        <View style={styles.steps}>
          {steps.map(([number, title, description]) => (
            <View key={number} style={styles.step}>
              <Text style={styles.stepNumber}>{number}</Text>
              <View style={styles.stepCopy}>
                <Text style={styles.stepTitle}>{title}</Text>
                <Text style={styles.stepDescription}>{description}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Eyebrow>Buyer and pickup checks</Eyebrow>
        <Heading style={styles.sectionTitle}>Clear terms for both sides.</Heading>
        <Card style={styles.safetyCard}>
          <Text style={styles.safetyTitle}>NID-reviewed buyers</Text>
          <Paragraph>Recycler accounts are checked before bidding is enabled.</Paragraph>
          <Hairline />
          <Text style={styles.safetyTitle}>Weight checked together</Text>
          <Paragraph>Confirm the collected weight on-site before payment.</Paragraph>
          <Hairline />
          <Text style={styles.safetyTitle}>Offers in the open</Text>
          <Paragraph>See each offer as a per-kilogram rate before you accept.</Paragraph>
        </Card>
      </View>

      <View style={styles.footer}>
        <Brand compact />
        <Text style={styles.footerNote}>
          Local reference rates are estimates, not guaranteed offers.
        </Text>
        <ActionButton
          title="Create an account"
          variant="secondary"
          onPress={() => router.push("/register")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: {
    minHeight: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  navLink: { color: palette.secondary, fontSize: 13, fontWeight: "600" },
  hero: { paddingTop: 32, gap: 16 },
  heroTitle: { fontSize: 36, lineHeight: 42, maxWidth: 520 },
  heroActions: { gap: 10, marginTop: 2 },
  primaryAction: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: palette.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  primaryActionText: { color: palette.background, fontWeight: "700", fontSize: 14 },
  primaryArrow: { color: palette.background, fontSize: 18 },
  secondaryAction: {
    height: 48,
    borderRadius: 8,
    borderColor: palette.border,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryActionText: { color: palette.primary, fontWeight: "600", fontSize: 13 },
  trustLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  trustItem: { color: palette.muted, fontSize: 11 },
  bullet: { color: palette.border, fontSize: 12 },
  section: { gap: 13, paddingTop: 9 },
  sectionHeading: { gap: 8 },
  sectionTitle: { fontSize: 22, lineHeight: 28, marginTop: 7 },
  rateDisclaimer: { fontSize: 12 },
  ratesCard: { paddingHorizontal: 15, paddingVertical: 0 },
  rateRow: {
    minHeight: 49,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  material: { color: palette.secondary, fontSize: 13 },
  price: { color: palette.primary, fontFamily: mono, fontSize: 12 },
  note: { color: palette.muted, fontSize: 11 },
  steps: { gap: 0 },
  step: {
    minHeight: 78,
    flexDirection: "row",
    gap: 15,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
  },
  stepNumber: { color: palette.muted, fontFamily: mono, fontSize: 12, paddingTop: 2 },
  stepCopy: { flex: 1, gap: 5 },
  stepTitle: { color: palette.primary, fontSize: 14, fontWeight: "600" },
  stepDescription: { color: palette.secondary, fontSize: 12, lineHeight: 18 },
  safetyCard: { gap: 11 },
  safetyTitle: { color: palette.primary, fontSize: 13, fontWeight: "600" },
  footer: { gap: 13, paddingTop: 10, borderTopWidth: 1, borderTopColor: palette.border },
  footerNote: { color: palette.muted, fontSize: 11, lineHeight: 16 },
});
