"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordField } from "@/components/auth/password-field";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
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
  const [submitError, setSubmitError] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    if (!loading && user) {
      router.replace(getDashboardPathForRole(user.role));
    }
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
      resetForm.reset();
    } catch {
      setResetError("Connection error. Please try again.");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
          Sign in
        </h1>
        <p className="mt-1.5 text-sm text-[#A1A1AA]">
          Use your registered email or Bangladesh phone number.
        </p>
      </div>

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
            <label className="flex min-h-[48px] cursor-pointer items-center gap-2.5 text-xs text-[#A1A1AA]">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-[#27272A] bg-[#1A1A1F] accent-[#10B981]"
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
              className="flex min-h-[48px] items-center px-1 text-xs font-medium text-[#A1A1AA] underline decoration-[#27272A] underline-offset-4 transition active:scale-[0.98] hover:text-[#FAFAFA]"
            >
              Reset password
            </button>
          </div>
        </div>

        {submitError ? (
          <p
            role="alert"
            className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-3 text-xs text-[#F43F5E]"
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

      <p className="mt-6 text-center text-sm text-[#A1A1AA]">
        New to EcoBid?{" "}
        <Link
          href="/register"
          className="font-medium text-[#10B981] underline decoration-[#10B981]/40 underline-offset-4"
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
            <div className="flex items-start gap-3 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3.5">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#10B981]" />
              <p className="text-xs leading-relaxed text-[#FAFAFA]">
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
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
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
                className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#F43F5E]"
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
