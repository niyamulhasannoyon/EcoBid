import { Link, router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../lib/auth-context";
import { ApiError } from "../lib/api";
import { loginSchema } from "../../lib/validations/auth";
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

export default function LoginScreen() {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showRecoveryNote, setShowRecoveryNote] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  function validateField(field: "identifier" | "password") {
    const parsed = loginSchema.safeParse({
      identifier,
      password,
      rememberMe,
    });
    if (parsed.success) {
      setErrors((current) => ({ ...current, [field]: "" }));
      return;
    }
    const issue = parsed.error.issues.find(
      (item) => String(item.path[0] ?? "") === field,
    );
    setErrors((current) => ({ ...current, [field]: issue?.message ?? "" }));
  }

  async function submit() {
    const parsed = loginSchema.safeParse({
      identifier,
      password,
      rememberMe,
    });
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
      const user = await login(parsed.data);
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
      } else {
        setFormError(
          error instanceof Error ? error.message : "Unable to sign in right now.",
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
        <Eyebrow>EcoBid account</Eyebrow>
        <Heading>Sign in to your account</Heading>
        <Paragraph>
          Use the email address or phone number registered to your account.
        </Paragraph>
      </View>

      {formError ? <InlineAlert>{formError}</InlineAlert> : null}

      <View style={styles.form}>
        <Field
          label="Email or phone number"
          autoCapitalize="none"
          autoComplete="username"
          keyboardType="email-address"
          value={identifier}
          onChangeText={(value) => {
            setIdentifier(value);
            setErrors((current) => ({ ...current, identifier: "" }));
          }}
          onBlur={() => validateField("identifier")}
          placeholder="you@example.com or 01XXXXXXXXX"
          error={errors.identifier}
        />
        <Field
          label="Password"
          autoComplete="password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setErrors((current) => ({ ...current, password: "" }));
          }}
          onBlur={() => validateField("password")}
          placeholder="Your password"
          secureTextEntry={!showPassword}
          error={errors.password}
          rightAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              hitSlop={8}
              onPress={() => setShowPassword((value) => !value)}
              style={styles.passwordToggle}
            >
              <Text style={styles.passwordToggleText}>
                {showPassword ? "Hide" : "Show"}
              </Text>
            </Pressable>
          }
        />

        <View style={styles.options}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: rememberMe }}
            onPress={() => setRememberMe((value) => !value)}
            style={styles.remember}
          >
            <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
              {rememberMe ? <Text style={styles.checkmark}>✓</Text> : null}
            </View>
            <Text style={styles.optionText}>Remember me</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowRecoveryNote((value) => !value)}
          >
            <Text style={styles.recoveryLink}>Forgot password?</Text>
          </Pressable>
        </View>

        {showRecoveryNote ? (
          <InlineAlert tone="info">
            Password recovery is not available in this release. Contact EcoBid
            support for account access help.
          </InlineAlert>
        ) : null}

        <ActionButton title="Sign in" onPress={submit} loading={loading} />
      </View>

      <View style={styles.signup}>
        <Text style={styles.signupText}>New to EcoBid?</Text>
        <Link href="/register" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.signupLink}>Create an account</Text>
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
    marginBottom: 34,
  },
  backLink: { color: palette.secondary, fontSize: 12, fontWeight: "500" },
  header: { gap: 12, marginBottom: 10 },
  form: { gap: 18 },
  passwordToggle: { position: "absolute", right: 12, paddingVertical: 8 },
  passwordToggleText: { color: palette.secondary, fontSize: 11, fontWeight: "600" },
  options: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: -2,
  },
  remember: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: { backgroundColor: palette.accent, borderColor: palette.accent },
  checkmark: { color: palette.background, fontSize: 12, fontWeight: "800" },
  optionText: { color: palette.secondary, fontSize: 12 },
  recoveryLink: { color: palette.secondary, fontSize: 12 },
  signup: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    marginTop: 16,
  },
  signupText: { color: palette.muted, fontSize: 12 },
  signupLink: { color: palette.primary, fontSize: 12, fontWeight: "600" },
});
