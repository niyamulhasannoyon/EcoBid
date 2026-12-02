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
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { getDashboardPathForRole } from "@/lib/geo";
import {
  loginSchema,
  passwordResetRequestSchema,
  type LoginFormInput,
  type LoginInput,
  type PasswordResetRequestInput,
} from "@/lib/validations/auth";
import type { AuthResponse } from "@/types/auth";

export function LoginForm() {
  const router = useRouter();
  const { user, loading, setSession } = useAuth();
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [resetError, setResetError] = useState("");
  const didAutoRedirectRef = useRef(false);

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
        return;
      }

      didAutoRedirectRef.current = true;
      await setSession(result.data.user, result.data.token);
      router.replace(getDashboardPathForRole(result.data.user.role));
    } catch {
      setSubmitError("Connection error. Check your internet and try again.");
    }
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
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ledger-ochre">
          Member Access
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ledger-ink">
          Sign in
        </h1>
        <p className="mt-1.5 text-sm text-ledger-secondary">
          Use your registered email or Bangladesh phone number.
        </p>
      </div>

      <Card className="p-4">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field
            label="Email or phone number"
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
              placeholder="Enter password"
              autoComplete="current-password"
              enterKeyHint="done"
              error={errors.password?.message}
              {...register("password")}
            />

            <div className="mt-2 flex items-center justify-between gap-2">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-ledger-secondary">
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
                className="flex min-h-[44px] items-center px-1 text-xs font-semibold text-ledger-forest underline decoration-ledger-forest/35 underline-offset-4 transition active:scale-[0.98] hover:text-ledger-forestHover"
              >
                Reset password
              </button>
            </div>
          </div>

          {submitError ? (
            <p
              role="alert"
              className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3.5 py-3 text-xs font-medium text-ledger-crimson"
            >
              {submitError}
            </p>
          ) : null}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? (
              <>
                <LoaderCircle size={17} className="animate-spin" /> Signing in...
              </>
            ) : (
              <>
                Sign In <ArrowRight size={16} />
              </>
            )}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-ledger-secondary">
        New to EcoBid?{" "}
        <Link
          href="/register"
          className="font-semibold text-ledger-forest underline decoration-ledger-forest/40 underline-offset-4"
        >
          Create Account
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
