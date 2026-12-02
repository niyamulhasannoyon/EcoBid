"use client";

import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordField } from "@/components/auth/password-field";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { getDashboardPathForRole } from "@/lib/geo";
import { isNativePlatform, triggerHaptic } from "@/lib/native";
import {
  loginSchema,
  passwordResetRequestSchema,
  type LoginFormInput,
  type LoginInput,
  type PasswordResetRequestInput,
} from "@/lib/validations/auth";
import type { AuthResponse } from "@/types/auth";

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  admin_unauthorized:
    "This Google account is not authorized for EcoBid Admin access.",
  google_access_denied: "Google sign-in was cancelled.",
  google_invalid_state:
    "Google sign-in session expired. Please try again.",
  google_not_configured:
    "Google OAuth is not configured on this server.",
  google_email_unverified:
    "Your Google account email must be verified to sign in.",
  google_oauth_failed:
    "Unable to complete Google sign-in. Please try again.",
  google_token_exchange_failed:
    "Unable to verify Google authorization code. Please try again.",
  google_profile_failed:
    "Unable to read your Google profile. Please try again.",
};

export function LoginForm() {
  const router = useRouter();
  const { user, loading, setSession } = useAuth();
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState("");
  const [errorShakeKey, setErrorShakeKey] = useState(0);
  const [googleRedirecting, setGoogleRedirecting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [resetError, setResetError] = useState("");
  const didAutoRedirectRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const errorCode = new URLSearchParams(window.location.search).get("error");
    if (errorCode && GOOGLE_ERROR_MESSAGES[errorCode]) {
      setSubmitError(GOOGLE_ERROR_MESSAGES[errorCode]);
    }
  }, []);

  useEffect(() => {
    if (loading || !user || didAutoRedirectRef.current) return;
    // Guard against redirect ping-pong if browser blocked session cookies
    if (typeof window !== "undefined") {
      const fromParam = new URLSearchParams(window.location.search).get("from");
      if (fromParam === "guard") return;
    }
    didAutoRedirectRef.current = true;
    router.replace(getDashboardPathForRole(user.role));
  }, [loading, user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput, unknown, LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", rememberMe: true },
  });

  const resetForm = useForm<PasswordResetRequestInput>({
    resolver: zodResolver(passwordResetRequestSchema),
    defaultValues: { identifier: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setSubmitError("");
    try {
      const { response, result } = await apiFetch<AuthResponse>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify(values),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        setSubmitError(result.error?.message ?? "Unable to sign in.");
        setErrorShakeKey((k) => k + 1);
        void triggerHaptic("error");
        return;
      }

      didAutoRedirectRef.current = true;
      await setSession(result.data.user, result.data.token);
      router.replace(getDashboardPathForRole(result.data.user.role));
    } catch {
      setSubmitError("Connection error. Check your internet and try again.");
      setErrorShakeKey((k) => k + 1);
      void triggerHaptic("error");
    }
  };

  const onInvalid = () => {
    void triggerHaptic("error");
  };

  const onResetSubmit = async (values: PasswordResetRequestInput) => {
    setResetError("");
    setResetNotice("");
    try {
      const { response, result } = await apiFetch<{
        submitted: boolean;
        message: string;
      }>("/api/auth/password-reset-request", {
        method: "POST",
        body: JSON.stringify(values),
      });
      if (!response.ok || !result.success || !result.data) {
        setResetError(result.error?.message ?? "Unable to submit request.");
        return;
      }
      setResetNotice(result.data.message);
      showToast({
        title: "Reset request logged",
        description: "EcoBid support will contact you to verify access.",
      });
      resetForm.reset();
    } catch {
      setResetError("Connection error. Please try again.");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.03em] text-ledger-ink">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-ledger-secondary">
          Sign in with your phone number or email.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
        <Field
          label="Phone number or email"
          placeholder="01XXXXXXXXX or name@example.com"
          autoComplete="username"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          error={errors.identifier?.message}
          {...register("identifier")}
        />

        <div>
          <PasswordField
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            enterKeyHint="done"
            error={errors.password?.message}
            {...register("password")}
          />

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-ledger-secondary">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-ledger-border bg-ledger-recessed accent-ledger-forest"
                {...register("rememberMe")}
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={() => {
                setResetNotice("");
                setResetError("");
                setResetOpen(true);
              }}
              className="flex min-h-[44px] items-center px-1 text-xs font-semibold text-ledger-forest transition hover:text-ledger-forestHover active:scale-[0.98]"
            >
              Forgot password?
            </button>
          </div>
        </div>

        {submitError ? (
          <p
            key={errorShakeKey}
            role="alert"
            className="eco-shake rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3.5 py-3 text-xs font-medium text-ledger-crimson"
          >
            {submitError}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={isSubmitting || googleRedirecting}
          className="group h-[52px] w-full rounded-xl text-[15px]"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle size={17} className="animate-spin" /> Signing in...
            </>
          ) : (
            <>
              Sign in{" "}
              <ArrowRight
                size={17}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </>
          )}
        </Button>
      </form>

      <div className="mt-5">
        <div className="relative flex items-center py-2">
          <div className="flex-grow border-t border-ledger-border" />
          <span className="mx-3 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-ledger-muted">
            Admin Panel Access
          </span>
          <div className="flex-grow border-t border-ledger-border" />
        </div>

        <a
          href="/api/auth/google/admin"
          onClick={(e) => {
            setGoogleRedirecting(true);
            if (isNativePlatform() && typeof window !== "undefined") {
              e.preventDefault();
              const base =
                process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "") ||
                window.location.origin;
              window.open(
                `${base}/api/auth/google/admin?platform=android`,
                "_system",
              );
              setTimeout(() => setGoogleRedirecting(false), 1500);
            }
          }}
          className="mt-2 inline-flex h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border border-ledger-border bg-ledger-surface px-4 text-sm font-semibold text-ledger-ink shadow-ledger transition hover:bg-ledger-recessed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ledger-forest"
        >
          {googleRedirecting ? (
            <LoaderCircle size={17} className="animate-spin" />
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
          )}
          <span>
            {googleRedirecting
              ? "Redirecting to Google..."
              : "Sign in with Google (Admin)"}
          </span>
        </a>
      </div>

      <p className="mt-6 text-center text-sm text-ledger-secondary">
        New to EcoBid?{" "}
        <Link
          href="/register"
          className="font-semibold text-ledger-forest hover:underline"
        >
          Create an account
        </Link>
      </p>

      <BottomSheet
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Password"
        subtitle="Request verification with EcoBid support"
      >
        {resetNotice ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-ledger-forest/35 bg-ledger-forest/10 p-3.5">
              <CheckCircle2
                size={18}
                className="mt-0.5 shrink-0 text-ledger-forest"
              />
              <p className="text-xs leading-relaxed text-ledger-ink">
                {resetNotice}
              </p>
            </div>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setResetOpen(false)}
            >
              Done
            </Button>
          </div>
        ) : (
          <form
            onSubmit={resetForm.handleSubmit(onResetSubmit)}
            className="space-y-4"
            noValidate
          >
            <p className="text-xs leading-relaxed text-ledger-secondary">
              Enter your registered Bangladesh phone number or email address. Support will verify your identity before issuing a reset code.
            </p>
            <Field
              label="Registered phone or email"
              placeholder="01XXXXXXXXX or name@example.com"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              error={resetForm.formState.errors.identifier?.message}
              {...resetForm.register("identifier")}
            />
            {resetError ? (
              <p
                role="alert"
                className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3.5 py-2.5 text-xs font-medium text-ledger-crimson"
              >
                {resetError}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={resetForm.formState.isSubmitting}
              className="w-full"
            >
              {resetForm.formState.isSubmitting ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" /> Sending...
                </>
              ) : (
                "Submit Reset Request"
              )}
            </Button>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
