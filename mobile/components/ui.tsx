import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export const palette = {
  background: "#09090B",
  panel: "#111113",
  raised: "#141417",
  border: "#27272A",
  primary: "#FAFAFA",
  secondary: "#A1A1AA",
  muted: "#71717A",
  accent: "#10B981",
  amber: "#FBBF24",
  error: "#FDA4AF",
};

export const mono = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

export function Screen({
  children,
  scroll = true,
  keyboard = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  keyboard?: boolean;
}) {
  const content = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.fixedContent}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      {keyboard ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.brand}>
      <View style={styles.brandMark} accessibilityElementsHidden>
        <View style={styles.brandLineTop} />
        <View style={styles.brandLineBottom} />
      </View>
      <Text style={[styles.brandName, compact && styles.brandNameCompact]}>
        EcoBid
      </Text>
    </View>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

export function Heading({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  return <Text style={[styles.heading, style]}>{children}</Text>;
}

export function Paragraph({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  return <Text style={[styles.paragraph, style]}>{children}</Text>;
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ActionButton({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "text";
  disabled?: boolean;
  loading?: boolean;
  style?: object;
}) {
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        variant === "text" && styles.buttonText,
        (disabled || loading) && styles.buttonDisabled,
        pressed && !disabled && !loading && styles.buttonPressed,
        style,
      ]}
    >
      <Text style={[styles.buttonLabel, primary && styles.buttonLabelPrimary]}>
        {loading ? "Please wait…" : title}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  error,
  style,
  inputStyle,
  rightAction,
  keyboardType = "default",
  ...inputProps
}: TextInputProps & {
  label: string;
  error?: string;
  style?: object;
  inputStyle?: object;
  rightAction?: ReactNode;
  keyboardType?: KeyboardTypeOptions;
}) {
  return (
    <View style={[styles.fieldWrap, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          {...inputProps}
          keyboardType={keyboardType}
          placeholderTextColor={palette.muted}
          selectionColor={palette.accent}
          style={[styles.input, rightAction ? styles.inputWithAction : undefined, inputStyle]}
        />
        {rightAction}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function InlineAlert({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "warning" | "info";
}) {
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.alert,
        tone === "warning" && styles.alertWarning,
        tone === "info" && styles.alertInfo,
      ]}
    >
      <Text
        style={[
          styles.alertText,
          tone === "warning" && styles.alertTextWarning,
          tone === "info" && styles.alertTextInfo,
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

export function Hairline() {
  return <View style={styles.hairline} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: palette.background },
  scrollContent: {
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 42,
    gap: 20,
  },
  fixedContent: {
    flex: 1,
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingHorizontal: 22,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: {
    width: 27,
    height: 27,
    padding: 5,
    justifyContent: "space-between",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: palette.accent,
  },
  brandLineTop: {
    width: 14,
    height: 5,
    borderRadius: 1,
    backgroundColor: palette.accent,
  },
  brandLineBottom: {
    width: 9,
    height: 5,
    borderRadius: 1,
    backgroundColor: palette.accent,
  },
  brandName: { color: palette.primary, fontSize: 17, fontWeight: "700" },
  brandNameCompact: { fontSize: 15 },
  eyebrow: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  heading: {
    color: palette.primary,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  paragraph: { color: palette.secondary, fontSize: 14, lineHeight: 21 },
  card: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 10,
    backgroundColor: palette.panel,
    padding: 16,
  },
  button: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 8,
  },
  buttonPrimary: {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  },
  buttonSecondary: {
    backgroundColor: "transparent",
    borderColor: palette.border,
  },
  buttonText: { borderColor: "transparent", minHeight: 40 },
  buttonLabel: { color: palette.primary, fontSize: 14, fontWeight: "600" },
  buttonLabelPrimary: { color: palette.background },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.8 },
  fieldWrap: { gap: 7 },
  fieldLabel: { color: palette.secondary, fontSize: 12, fontWeight: "500" },
  inputRow: { position: "relative", justifyContent: "center" },
  input: {
    minHeight: 48,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 8,
    color: palette.primary,
    backgroundColor: palette.background,
    fontSize: 14,
  },
  inputWithAction: { paddingRight: 76 },
  fieldError: { color: palette.error, fontSize: 12, lineHeight: 17 },
  alert: {
    borderWidth: 1,
    borderColor: "#7F1D1D",
    backgroundColor: "#190D10",
    borderRadius: 8,
    padding: 12,
  },
  alertWarning: { borderColor: "#713F12", backgroundColor: "#17120A" },
  alertInfo: { borderColor: palette.border, backgroundColor: palette.panel },
  alertText: { color: palette.error, fontSize: 12, lineHeight: 18 },
  alertTextWarning: { color: palette.amber },
  alertTextInfo: { color: palette.secondary },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: palette.border },
});
