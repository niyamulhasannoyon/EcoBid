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
import { Card } from "@/components/ui/card";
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
    <Card className="p-6 sm:p-8">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
          Welcome back
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          Sign in to EcoBid
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Pick up where your neighborhood recycling left off.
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
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-400">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-white/20 bg-black/30 accent-emerald-400"
                {...register("rememberMe")}
              />
              Remember me
            </label>
            <a href="mailto:support@ecobid.bd?subject=Password%20reset" className="text-sm text-emerald-300 hover:text-emerald-200">
              Forgot password?
            </a>
          </div>
        </div>
        {submitError && (
          <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">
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
        <Link href="/register" className="font-semibold text-emerald-300 hover:text-emerald-200">
          Create an account
        </Link>
      </p>
    </Card>
  );
}
