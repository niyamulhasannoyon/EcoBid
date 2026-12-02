import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { UserRole } from "../../types/auth";
import {
  normalizeBangladeshPhone,
  normalizeWhitespace,
  registerSchema,
} from "../../lib/validations/auth";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import {
  ActionButton,
  Brand,
  Eyebrow,
  Field,
  Heading,
  InlineAlert,
  Paragraph,
  Screen,
  palette,
} from "../components/ui";

const radii = [5, 10, 15, 20, 30, 50];

type FormValues = {
  role: UserRole;
  fullName: string;
  phone: string;
  email: string;
  area: string;
  password: string;
  confirmPassword: string;
  businessName: string;
  nidNumber: string;
  serviceRadiusKm: number;
};

function getPasswordChecks(password: string) {
  return {
    length: password.length >= 8,
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
    noSpaces: !/\s/.test(password),
  };
}

function getPasswordStrength(password: string) {
  if (!password) return { score: 0, label: "" };
  const checks = getPasswordChecks(password);
  const met =
    Number(checks.length) +
    Number(checks.lower) +
    Number(checks.upper) +
    Number(checks.number) +
    Number(checks.symbol);
  if (met <= 2 || !checks.noSpaces) return { score: 1, label: "Weak" };
  if (met <= 4) return { score: 2, label: "Fair" };
  return { score: 3, label: "Strong" };
}

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const initialRole: UserRole =
    params.role === "RECYCLER" ? "RECYCLER" : "HOUSEHOLD";
  const { register } = useAuth();
  const [values, setValues] = useState<FormValues>({
    role: initialRole,
    fullName: "",
    phone: "",
    email: "",
    area: "",
    password: "",
    confirmPassword: "",
    businessName: "",
    nidNumber: "",
    serviceRadiusKm: 10,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const strength = useMemo(
    () => getPasswordStrength(values.password),
    [values.password],
  );
  const passwordChecks = useMemo(
    () => getPasswordChecks(values.password),
    [values.password],
  );

  useEffect(() => {
    const role: UserRole = params.role === "RECYCLER" ? "RECYCLER" : "HOUSEHOLD";
    setValues((current) => ({ ...current, role }));
  }, [params.role]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  function validateField(field: keyof FormValues) {
    let nextValues = values;
    if (field === "fullName" || field === "area" || field === "businessName") {
      const normalized = normalizeWhitespace(values[field]);
      if (normalized !== values[field]) {
        nextValues = { ...values, [field]: normalized };
        setValues(nextValues);
      }
    } else if (field === "phone") {
      const normalized = normalizeBangladeshPhone(values.phone);
      if (normalized !== values.phone) {
        nextValues = { ...values, phone: normalized };
        setValues(nextValues);
      }
    } else if (field === "email") {
      const normalized = values.email.trim().toLowerCase();
      if (normalized !== values.email) {
        nextValues = { ...values, email: normalized };
        setValues(nextValues);
      }
    }

    const parsed = registerSchema.safeParse(nextValues);
    if (parsed.success) {
      setErrors((current) => ({ ...current, [field]: "" }));
      return;
    }

    const issue = parsed.error.issues.find(
      (item) => String(item.path[0] ?? "") === field,
    );
    setErrors((current) => ({
      ...current,
      [field]: issue?.message ?? "",
    }));
  }

  async function submit() {
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        fieldErrors[key] ??= issue.message;
      }
      setErrors(fieldErrors);
      setFormError("");
      return;
    }

    setErrors({});
    setFormError("");
    setLoading(true);
    try {
      const user = await register(parsed.data);
      router.replace(
        user.role === "HOUSEHOLD"
          ? "/dashboard/household"
          : "/dashboard/recycler",
      );
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        setErrors(
          Object.fromEntries(
            Object.entries(error.fieldErrors).map(([field, messages]) => [
              field,
              messages[0] ?? "Check this field.",
            ]),
          ),
        );
        setFormError(error.message);
      } else {
        setFormError(
          error instanceof Error
            ? error.message
            : "Unable to create your account right now.",
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen keyboard>
      <View style={styles.topbar}>
        <Link href="/" asChild>
          <Pressable accessibilityRole="link">
            <Brand />
          </Pressable>
        </Link>
        <Link href="/" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.backLink}>Back</Text>
          </Pressable>
        </Link>
      </View>

      <View style={styles.header}>
        <Eyebrow>Create an EcoBid account</Eyebrow>
        <Heading>Create your account</Heading>
        <Paragraph>
          Register with your Bangladesh phone number and collection area.
        </Paragraph>
      </View>

      <View style={styles.roleWrap}>
        <Text style={styles.label}>Account type</Text>
        <View style={styles.rolePicker}>
          {(["HOUSEHOLD", "RECYCLER"] as const).map((role) => {
            const selected = values.role === role;
            const title =
              role === "HOUSEHOLD" ? "Household seller" : "Recycler buyer";
            return (
              <Pressable
                key={role}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => update("role", role)}
                style={[styles.roleOption, selected && styles.roleSelected]}
              >
                <Text style={[styles.roleTitle, selected && styles.roleTextSelected]}>
                  {title}
                </Text>
                <Text style={styles.roleDescription}>
                  {role === "HOUSEHOLD" ? "Sell recyclables" : "Buy recyclables"}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {formError ? <InlineAlert>{formError}</InlineAlert> : null}

      <View style={styles.form}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Account details</Text>
          <View style={styles.rule} />
        </View>
        <Field
          label="Full name"
          autoComplete="name"
          maxLength={80}
          value={values.fullName}
          onChangeText={(value) => update("fullName", value)}
          onBlur={() => validateField("fullName")}
          placeholder="Your full name"
          error={errors.fullName}
        />
        <Field
          label="Bangladesh phone"
          autoComplete="tel"
          keyboardType="phone-pad"
          maxLength={16}
          value={values.phone}
          onChangeText={(value) => update("phone", value)}
          onBlur={() => validateField("phone")}
          placeholder="01XXXXXXXXX or +8801XXXXXXXXX"
          error={errors.phone}
        />
        <Field
          label="Email address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          maxLength={254}
          value={values.email}
          onChangeText={(value) => update("email", value)}
          onBlur={() => validateField("email")}
          placeholder="name@example.com"
          error={errors.email}
        />

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Location</Text>
          <View style={styles.rule} />
        </View>
        <Field
          label="Area / address"
          autoComplete="street-address"
          maxLength={160}
          value={values.area}
          onChangeText={(value) => update("area", value)}
          onBlur={() => validateField("area")}
          placeholder="e.g. Dhanmondi, Dhaka"
          error={errors.area}
        />

        {values.role === "RECYCLER" ? (
          <>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Business & NID verification</Text>
              <View style={styles.rule} />
            </View>
            <Field
              label="Shop / business name"
              value={values.businessName}
              onChangeText={(value) => update("businessName", value)}
              placeholder="Your business name"
              error={errors.businessName}
            />
            <Field
              label="NID number"
              keyboardType="number-pad"
              value={values.nidNumber}
              onChangeText={(value) => update("nidNumber", value)}
              placeholder="10, 13, or 17 digits"
              error={errors.nidNumber}
            />
            <View style={styles.radiusWrap}>
              <Text style={styles.label}>Service radius</Text>
              <View style={styles.radiusOptions}>
                {radii.map((radius) => {
                  const selected = values.serviceRadiusKm === radius;
                  return (
                    <Pressable
                      key={radius}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => update("serviceRadiusKm", radius)}
                      style={[
                        styles.radiusOption,
                        selected && styles.radiusSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.radiusText,
                          selected && styles.radiusTextSelected,
                        ]}
                      >
                        {radius} km
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.serviceRadiusKm ? (
                <Text style={styles.errorText}>{errors.serviceRadiusKm}</Text>
              ) : null}
            </View>
          </>
        ) : null}

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.rule} />
        </View>
        <Field
          label="Password"
          maxLength={72}
          value={values.password}
          onChangeText={(value) => update("password", value)}
          onBlur={() => validateField("password")}
          placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
          secureTextEntry={!showPassword}
          error={errors.password}
          rightAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              hitSlop={8}
              onPress={() => setShowPassword((visible) => !visible)}
              style={styles.passwordToggle}
            >
              <Text style={styles.passwordToggleText}>
                {showPassword ? "Hide" : "Show"}
              </Text>
            </Pressable>
          }
        />
        {values.password ? (
          <View style={styles.strengthWrap}>
            <View style={styles.strengthTrack}>
              <View
                style={[
                  styles.strengthFill,
                  { width: `${(strength.score / 3) * 100}%` },
                  strength.score === 1 && styles.strengthWeak,
                  strength.score === 2 && styles.strengthFair,
                  strength.score === 3 && styles.strengthStrong,
                ]}
              />
            </View>
            <Text style={styles.strengthLabel}>
              Password strength: {strength.label.toLowerCase()} ·{" "}
              {[
                passwordChecks.length ? "✓ 8+ chars" : "8+ chars",
                passwordChecks.upper ? "✓ A-Z" : "A-Z",
                passwordChecks.lower ? "✓ a-z" : "a-z",
                passwordChecks.number ? "✓ 0-9" : "0-9",
                passwordChecks.symbol ? "✓ symbol" : "symbol",
              ].join(" · ")}
            </Text>
          </View>
        ) : null}
        <Field
          label="Confirm password"
          maxLength={72}
          value={values.confirmPassword}
          onChangeText={(value) => update("confirmPassword", value)}
          onBlur={() => validateField("confirmPassword")}
          placeholder="Enter your password again"
          secureTextEntry={!showConfirmation}
          error={errors.confirmPassword}
          rightAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                showConfirmation ? "Hide confirmation" : "Show confirmation"
              }
              hitSlop={8}
              onPress={() => setShowConfirmation((visible) => !visible)}
              style={styles.passwordToggle}
            >
              <Text style={styles.passwordToggleText}>
                {showConfirmation ? "Hide" : "Show"}
              </Text>
            </Pressable>
          }
        />

        <ActionButton
          title={values.role === "HOUSEHOLD" ? "Create seller account" : "Create recycler account"}
          onPress={submit}
          loading={loading}
          style={styles.submitButton}
        />
      </View>

      <View style={styles.signin}>
        <Text style={styles.signinText}>Already have an account?</Text>
        <Link href="/login" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.signinLink}>Sign in</Text>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },
  backLink: { color: palette.secondary, fontSize: 12, fontWeight: "500" },
  header: { gap: 11 },
  roleWrap: { gap: 8 },
  label: { color: palette.secondary, fontSize: 12, fontWeight: "500" },
  rolePicker: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.background,
  },
  roleOption: { flex: 1, minHeight: 60, justifyContent: "center", padding: 9, gap: 4 },
  roleSelected: { backgroundColor: palette.raised, borderRadius: 6 },
  roleTitle: { color: palette.secondary, fontSize: 12, fontWeight: "500" },
  roleTextSelected: { color: palette.primary },
  roleDescription: { color: palette.muted, fontSize: 10 },
  form: { gap: 16 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  sectionTitle: { color: palette.secondary, fontSize: 12, fontWeight: "600" },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: palette.border },
  radiusWrap: { gap: 9 },
  radiusOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  radiusOption: {
    minHeight: 38,
    minWidth: 76,
    paddingHorizontal: 10,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radiusSelected: { borderColor: palette.accent, backgroundColor: "#0D2019" },
  radiusText: { color: palette.secondary, fontSize: 11 },
  radiusTextSelected: { color: "#6EE7B7", fontWeight: "600" },
  errorText: { color: palette.error, fontSize: 12 },
  passwordToggle: { position: "absolute", right: 12, paddingVertical: 8 },
  passwordToggleText: { color: palette.secondary, fontSize: 11, fontWeight: "600" },
  strengthWrap: { gap: 6, marginTop: -8 },
  strengthTrack: {
    height: 3,
    backgroundColor: palette.border,
    borderRadius: 2,
    overflow: "hidden",
  },
  strengthFill: { height: 3, borderRadius: 2 },
  strengthWeak: { backgroundColor: "#FB7185" },
  strengthFair: { backgroundColor: palette.amber },
  strengthStrong: { backgroundColor: palette.accent },
  strengthLabel: { color: palette.muted, fontSize: 10 },
  submitButton: { marginTop: 4 },
  signin: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  signinText: { color: palette.muted, fontSize: 12 },
  signinLink: { color: palette.primary, fontSize: 12, fontWeight: "600" },
});
