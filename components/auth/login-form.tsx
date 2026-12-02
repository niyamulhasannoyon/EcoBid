"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import {
  loginSchema,
  type LoginFormInput,
  type LoginInput,
} from "@/lib/validations/auth";
import type { ApiResponse, AuthResponse } from "@/types/auth";

export function LoginForm() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [submitError, setSubmitError] = useState("");
  const [showRecoveryNote, setShowRecoveryNote] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput, unknown, LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", rememberMe: false },
  });

  const onSubmit = async (values: LoginInput) => {
    setSubmitError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as ApiResponse<AuthResponse>;
      if (!response.ok || !result.success || !result.data) {
        setSubmitError(result.error?.message ?? "Unable to sign in.");
        return;
      }
      setUser(result.data.user);
      router.push(
        result.data.user.role === "HOUSEHOLD"
          ? "/dashboard/household"
          : "/dashboard/recycler",
      );
    } catch {
      setSubmitError("Connection error. Check your internet and try again.");
    }
  };

  return (
    <div>
      <div className="mb-7">
        <p className="text-xs font-medium text-zinc-500">EcoBid account</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">
          Sign in to your account
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Use the email address or phone number registered to your account.
        </p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Field
          label="Email or phone number"
          placeholder="you@example.com or 01XXXXXXXXX"
          autoComplete="username"
          error={errors.identifier?.message}
          {...register("identifier")}
        />
        <div>
          <PasswordField
            label="Password"
            placeholder="Your password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register("password")}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-zinc-700 bg-[#09090B] accent-emerald-500"
                {...register("rememberMe")}
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={() => setShowRecoveryNote((shown) => !shown)}
              aria-expanded={showRecoveryNote}
              className="text-xs text-zinc-400 underline decoration-zinc-700 underline-offset-4 transition hover:text-zinc-200"
            >
              Forgot password?
            </button>
          </div>
          {showRecoveryNote && (
            <p
              role="status"
              className="mt-3 rounded-md border border-zinc-800 bg-[#111113] px-3 py-2.5 text-xs leading-5 text-zinc-400"
            >
              Password reset is not available yet. Contact EcoBid support with your registered phone number or email.
            </p>
          )}
        </div>
        {submitError && (
          <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/[0.06] px-3 py-2.5 text-xs text-rose-300">
            {submitError}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <LoaderCircle size={17} className="animate-spin" />}
          {isSubmitting ? "Signing in…" : "Sign in"}
          {!isSubmitting && <ArrowRight size={16} />}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">
        New to EcoBid?{" "}
        <Link
          href="/register"
          className="font-medium text-zinc-200 underline decoration-zinc-700 underline-offset-4 hover:text-white"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
