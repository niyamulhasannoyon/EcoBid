"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Check, LoaderCircle, Recycle, Store, UserRound } from "lucide-react";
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
  registerSchema,
  type RegisterFormInput,
  type RegisterInput,
} from "@/lib/validations/auth";
import type { ApiResponse, AuthResponse, UserRole } from "@/types/auth";

const roles: { value: UserRole; title: string; description: string; icon: typeof UserRound }[] = [
  {
    value: "HOUSEHOLD",
    title: "Household Seller",
    description: "Turn recyclable waste into extra income.",
    icon: UserRound,
  },
  {
    value: "RECYCLER",
    title: "Recycler Buyer",
    description: "Find quality recyclables around you.",
    icon: Store,
  },
];

export function RegisterForm({ initialRole }: { initialRole: UserRole }) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [submitError, setSubmitError] = useState("");
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput, unknown, RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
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
    },
  });
  const role = watch("role");

  const onSubmit = async (values: RegisterInput) => {
    setSubmitError("");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as ApiResponse<AuthResponse>;
      if (!response.ok || !result.success || !result.data) {
        if (result.error?.fieldErrors) {
          Object.entries(result.error.fieldErrors).forEach(([name, messages]) => {
            if (messages?.[0]) {
              setError(name as keyof RegisterInput, {
                type: "server",
                message: messages[0],
              });
            }
          });
        }
        setSubmitError(result.error?.message ?? "Unable to create your account.");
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
    <Card className="p-5 sm:p-8">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
          Create your account
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          Join the circular economy
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Get fair offers for recyclable waste in your neighborhood.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <fieldset>
          <legend className="mb-3 text-sm font-medium text-zinc-200">I want to…</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {roles.map(({ value, title, description, icon: Icon }) => (
              <button
                type="button"
                key={value}
                onClick={() => setValue("role", value, { shouldValidate: true })}
                className={`relative rounded-xl border p-4 text-left transition ${
                  role === value
                    ? "border-emerald-400/70 bg-emerald-400/[0.08] ring-1 ring-emerald-400/20"
                    : "border-white/10 bg-white/[0.02] hover:border-white/20"
                }`}
              >
                {role === value && (
                  <span className="absolute right-3 top-3 rounded-full bg-emerald-400 p-1 text-zinc-950">
                    <Check size={12} />
                  </span>
                )}
                <Icon className={role === value ? "text-emerald-300" : "text-zinc-400"} size={20} />
                <span className="mt-3 block text-sm font-semibold text-white">{title}</span>
                <span className="mt-1 block pr-3 text-xs leading-5 text-zinc-400">
                  {description}
                </span>
              </button>
            ))}
          </div>
          <input type="hidden" {...register("role")} />
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" placeholder="Your name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
          <Field label="Bangladesh phone" placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" error={errors.phone?.message} {...register("phone")} />
        </div>
        <Field label="Email address" type="email" placeholder="you@example.com" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Field label="Area / address" placeholder="e.g. Dhanmondi, Dhaka" autoComplete="street-address" error={errors.area?.message} {...register("area")} />

        {role === "RECYCLER" && (
          <div className="space-y-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.035] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
              <Recycle size={16} /> Recycler details
            </div>
            <Field label="Shop / business name" placeholder="Your business name" error={errors.businessName?.message} {...register("businessName")} />
            <Field label="NID number" placeholder="10, 13, or 17 digits" inputMode="numeric" error={errors.nidNumber?.message} {...register("nidNumber")} />
            <div>
              <label htmlFor="serviceRadiusKm" className="mb-2 block text-sm font-medium text-zinc-200">
                Service radius
              </label>
              <select
                id="serviceRadiusKm"
                className="w-full rounded-xl border border-white/10 bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/10"
                {...register("serviceRadiusKm", { valueAsNumber: true })}
              >
                {[5, 10, 15, 20, 30, 50].map((km) => (
                  <option key={km} value={km}>{km} km</option>
                ))}
              </select>
              {errors.serviceRadiusKm?.message && (
                <p className="mt-2 text-xs text-rose-300">{errors.serviceRadiusKm.message}</p>
              )}
            </div>
            <p className="text-xs leading-5 text-zinc-500">
              Your NID will be reviewed before you can accept marketplace offers.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordField label="Password" placeholder="At least 8 characters" autoComplete="new-password" error={errors.password?.message} {...register("password")} />
          <PasswordField label="Confirm password" placeholder="Re-enter password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
        </div>

        {submitError && (
          <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">
            {submitError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? <LoaderCircle size={17} className="animate-spin" /> : null}
          {isSubmitting ? "Creating account…" : "Create account"}
          {!isSubmitting && <ArrowRight size={16} />}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-400">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-emerald-300 hover:text-emerald-200">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
