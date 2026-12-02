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
  registerSchema,
  type RegisterFormInput,
  type RegisterInput,
} from "@/lib/validations/auth";
import type { ApiResponse, AuthResponse, UserRole } from "@/types/auth";

const roles: { value: UserRole; title: string; description: string }[] = [
  {
    value: "HOUSEHOLD",
    title: "Household seller",
    description: "Sell recyclables",
  },
  {
    value: "RECYCLER",
    title: "Recycler buyer",
    description: "Buy recyclables",
  },
];

const serviceRadii = [5, 10, 15, 20, 30, 50];

function getPasswordStrength(password: string) {
  if (!password) return null;

  const score =
    Number(password.length >= 8) +
    Number(/[a-z]/.test(password) && /\d/.test(password)) +
    Number(/[A-Z]/.test(password) || /[^a-zA-Z0-9]/.test(password));

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-rose-400" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-400" };
  return { score: 3, label: "Strong", color: "bg-emerald-500" };
}

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="border-b border-zinc-800 pb-2 text-xs font-medium text-zinc-300">
      {children}
    </h2>
  );
}

export function RegisterForm({
  initialRole,
  onRoleChange,
}: {
  initialRole: UserRole;
  onRoleChange: (role: UserRole) => void;
}) {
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
  const password = watch("password") ?? "";
  const selectedRadius = watch("serviceRadiusKm");
  const passwordStrength = getPasswordStrength(password);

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

  const selectRole = (selectedRole: UserRole) => {
    setValue("role", selectedRole, { shouldValidate: true, shouldDirty: true });
    onRoleChange(selectedRole);
  };

  return (
    <section>
      <header className="mb-6">
        <p className="text-xs text-zinc-500">EcoBid account</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-5 text-zinc-400">
          Register with your Bangladesh phone number and collection area.
        </p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-zinc-300">
            Account type
          </legend>
          <div
            role="radiogroup"
            aria-label="Account type"
            className="grid grid-cols-2 rounded-md border border-zinc-800 bg-[#09090B] p-1"
          >
            {roles.map(({ value, title, description }) => {
              const selected = role === value;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  key={value}
                  onClick={() => selectRole(value)}
                  className={`flex min-h-[58px] items-center justify-between gap-2 rounded px-3 py-2 text-left transition-colors ${
                    selected
                      ? "bg-[#141417] text-zinc-100"
                      : "text-zinc-400 hover:bg-[#111113]"
                  }`}
                >
                  <span>
                    <span className="block text-xs font-medium">{title}</span>
                    <span className="mt-1 block text-[11px] text-zinc-500">
                      {description}
                    </span>
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      selected ? "bg-emerald-500" : "border border-zinc-700"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <input type="hidden" {...register("role")} />
        </fieldset>

        <section className="space-y-4">
          <SectionHeading>Account details</SectionHeading>
          <Field
            label="Full name"
            placeholder="Your full name"
            autoComplete="name"
            error={errors.fullName?.message}
            {...register("fullName")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Bangladesh phone"
              placeholder="01XXXXXXXXX"
              inputMode="tel"
              autoComplete="tel"
              error={errors.phone?.message}
              {...register("phone")}
            />
            <Field
              label="Email address"
              type="email"
              placeholder="name@example.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register("email")}
            />
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeading>Location</SectionHeading>
          <Field
            label="Area / address"
            placeholder="e.g. Dhanmondi, Dhaka"
            autoComplete="street-address"
            error={errors.area?.message}
            {...register("area")}
          />
        </section>

        {role === "RECYCLER" && (
          <section className="space-y-4">
            <SectionHeading>Business & NID verification</SectionHeading>
            <Field
              label="Shop / business name"
              placeholder="Registered business name"
              autoComplete="organization"
              error={errors.businessName?.message}
              {...register("businessName")}
            />
            <Field
              label="NID number"
              placeholder="10, 13, or 17 digits"
              inputMode="numeric"
              error={errors.nidNumber?.message}
              {...register("nidNumber")}
            />
            <div>
              <p id="service-radius-label" className="mb-2 text-xs font-medium text-zinc-300">
                Service radius
              </p>
              <div
                role="group"
                aria-labelledby="service-radius-label"
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
              >
                {serviceRadii.map((km) => {
                  const selected = selectedRadius === km;
                  return (
                    <button
                      key={km}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setValue("serviceRadiusKm", km, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                      className={`h-9 rounded-md border text-xs transition-colors ${
                        selected
                          ? "border-emerald-500 bg-[#111113] text-zinc-100"
                          : "border-zinc-800 bg-[#09090B] text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      <span className="font-mono tabular-nums">{km} km</span>
                    </button>
                  );
                })}
              </div>
              <input
                type="hidden"
                {...register("serviceRadiusKm", { valueAsNumber: true })}
              />
              {errors.serviceRadiusKm?.message && (
                <p className="mt-2 text-xs text-rose-400">
                  {errors.serviceRadiusKm.message}
                </p>
              )}
              <p className="mt-2 text-[11px] leading-5 text-zinc-500">
                We’ll show listings from households inside this distance.
              </p>
            </div>
          </section>
        )}

        <section className="space-y-4">
          <SectionHeading>Security</SectionHeading>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <PasswordField
                label="Password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                error={errors.password?.message}
                {...register("password")}
              />
              {passwordStrength && (
                <div className="mt-2" aria-live="polite">
                  <div className="flex gap-1" aria-hidden="true">
                    {[0, 1, 2].map((segment) => (
                      <span
                        key={segment}
                        className={`h-1 flex-1 rounded-full ${
                          segment < passwordStrength.score
                            ? passwordStrength.color
                            : "bg-zinc-800"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Password strength: {passwordStrength.label}
                  </p>
                </div>
              )}
            </div>
            <PasswordField
              label="Confirm password"
              placeholder="Re-enter password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />
          </div>
        </section>

        {submitError && (
          <p
            role="alert"
            className="rounded-md border border-rose-500/30 bg-rose-500/[0.06] px-3 py-2.5 text-xs text-rose-300"
          >
            {submitError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <LoaderCircle size={16} className="animate-spin" />}
          {isSubmitting ? "Creating account…" : "Create account"}
          {!isSubmitting && <ArrowRight size={15} />}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-medium text-zinc-200 underline decoration-zinc-700 underline-offset-4 hover:text-white"
        >
          Sign in
        </Link>
      </p>
    </section>
  );
}
