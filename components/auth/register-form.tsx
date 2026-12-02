"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Camera,
  Check,
  LoaderCircle,
  LocateFixed,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { apiFetch } from "@/lib/api-client";
import { DHAKA_AREA_PRESETS, SERVICE_RADII_KM } from "@/lib/constants";
import { compressImageFile, getCurrentLocation } from "@/lib/device";
import { getDashboardPathForRole } from "@/lib/geo";
import {
  registerSchema,
  type RegisterFormInput,
  type RegisterInput,
} from "@/lib/validations/auth";
import type { AuthResponse } from "@/types/auth";

type RegistrationRole = "HOUSEHOLD" | "RECYCLER";

const roles: { value: RegistrationRole; title: string; subtitle: string }[] = [
  {
    value: "HOUSEHOLD",
    title: "Household Seller",
    subtitle: "Sell recyclables",
  },
  {
    value: "RECYCLER",
    title: "Recycler Buyer",
    subtitle: "Bid & collect",
  },
];

function getPasswordStrength(password: string) {
  if (!password) return null;

  const score =
    Number(password.length >= 8) +
    Number(/[a-z]/.test(password) && /\d/.test(password)) +
    Number(/[A-Z]/.test(password) && /[^a-zA-Z0-9]/.test(password));

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-[#F43F5E]" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-[#F59E0B]" };
  return { score: 3, label: "Strong", color: "bg-[#10B981]" };
}

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="border-b border-[#27272A] pb-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
      {children}
    </h2>
  );
}

export function RegisterForm({
  initialRole,
}: {
  initialRole: RegistrationRole;
}) {
  const router = useRouter();
  const { setSession } = useAuth();
  const [submitError, setSubmitError] = useState("");
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsNotice, setGpsNotice] = useState("");
  const [nidPhotoPreview, setNidPhotoPreview] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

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
      lat: null,
      lng: null,
      password: "",
      confirmPassword: "",
      businessName: "",
      nidNumber: "",
      nidPhotoUrl: null,
      serviceRadiusKm: 10,
    },
  });

  const role = watch("role");
  const password = watch("password") ?? "";
  const selectedRadius = watch("serviceRadiusKm");
  const lat = watch("lat");
  const lng = watch("lng");
  const passwordStrength = getPasswordStrength(password);

  const handleUseGps = async () => {
    setGpsBusy(true);
    setGpsNotice("");
    try {
      const coords = await getCurrentLocation();
      setValue("lat", coords.lat, { shouldDirty: true });
      setValue("lng", coords.lng, { shouldDirty: true });
      setGpsNotice(`GPS locked (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
    } catch (err) {
      setGpsNotice(
        err instanceof Error ? err.message : "Could not capture GPS location.",
      );
    } finally {
      setGpsBusy(false);
    }
  };

  const handleNidPhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const compressed = await compressImageFile(file, 1080, 0.72);
      setNidPhotoPreview(compressed);
      setValue("nidPhotoUrl", compressed, { shouldDirty: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to process NID photo.",
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const onSubmit = async (values: RegisterInput) => {
    setSubmitError("");
    try {
      const { response, result } = await apiFetch<AuthResponse>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify(values),
        },
      );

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

      await setSession(result.data.user, result.data.token);
      router.replace(getDashboardPathForRole(result.data.user.role));
    } catch {
      setSubmitError("Connection error. Check your internet and try again.");
    }
  };

  return (
    <section>
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
          Create Account
        </h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">
          Register with your Bangladesh phone number and area.
        </p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-[#A1A1AA]">
            Account role
          </legend>
          <div
            role="radiogroup"
            aria-label="Account role"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#27272A] bg-[#121215] p-1"
          >
            {roles.map(({ value, title, subtitle }) => {
              const selected = role === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    setValue("role", value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  className={`flex min-h-[54px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition active:scale-[0.98] ${
                    selected
                      ? "bg-[#1A1A1F] text-[#FAFAFA] ring-1 ring-[#10B981]/60"
                      : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">
                      {title}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-[#A1A1AA]">
                      {subtitle}
                    </span>
                  </span>
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      selected
                        ? "bg-[#10B981]"
                        : "border border-[#27272A] bg-transparent"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <input type="hidden" {...register("role")} />
        </fieldset>

        <section className="space-y-4">
          <SectionHeading>Personal Details</SectionHeading>
          <Field
            label="Full name"
            placeholder="e.g. Tariqul Islam"
            autoComplete="name"
            enterKeyHint="next"
            error={errors.fullName?.message}
            {...register("fullName")}
          />
          <Field
            label="Bangladesh phone"
            type="tel"
            placeholder="01XXXXXXXXX"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <Field
            label="Email address"
            type="email"
            placeholder="name@example.com"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            error={errors.email?.message}
            {...register("email")}
          />
        </section>

        <section className="space-y-3">
          <SectionHeading>Location</SectionHeading>
          <Field
            label="Area / Thana"
            placeholder="e.g. Dhanmondi, Dhaka"
            list="dhaka-area-presets"
            autoComplete="street-address"
            enterKeyHint="next"
            error={errors.area?.message}
            {...register("area")}
          />
          <datalist id="dhaka-area-presets">
            {DHAKA_AREA_PRESETS.map((preset) => (
              <option key={preset} value={preset} />
            ))}
          </datalist>

          <div className="flex items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="small"
              onClick={handleUseGps}
              disabled={gpsBusy}
              className="w-full justify-center"
            >
              {gpsBusy ? (
                <LoaderCircle size={15} className="animate-spin text-[#10B981]" />
              ) : (
                <LocateFixed size={15} className="text-[#10B981]" />
              )}
              {gpsBusy
                ? "Reading GPS..."
                : typeof lat === "number" && typeof lng === "number"
                  ? "Update Current GPS"
                  : "Use Current GPS (Optional)"}
            </Button>
          </div>
          {gpsNotice ? (
            <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#10B981]">
              <Check size={13} /> {gpsNotice}
            </p>
          ) : null}
        </section>

        {role === "RECYCLER" ? (
          <section className="space-y-4">
            <SectionHeading>Business & NID</SectionHeading>
            <Field
              label="Shop / Business name"
              placeholder="e.g. Green Scrap Enterprise"
              autoComplete="organization"
              enterKeyHint="next"
              error={errors.businessName?.message}
              {...register("businessName")}
            />
            <Field
              label="NID number"
              placeholder="10, 13, or 17 digits"
              inputMode="numeric"
              enterKeyHint="next"
              error={errors.nidNumber?.message}
              {...register("nidNumber")}
            />

            <div>
              <p
                id="service-radius-label"
                className="mb-2 text-xs font-medium text-[#A1A1AA]"
              >
                Service radius
              </p>
              <div
                role="group"
                aria-labelledby="service-radius-label"
                className="grid grid-cols-3 gap-2"
              >
                {SERVICE_RADII_KM.map((km) => {
                  const selected = Number(selectedRadius) === km;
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
                      className={`min-h-[48px] rounded-xl border font-mono text-xs tabular-nums transition active:scale-[0.98] ${
                        selected
                          ? "border-[#10B981] bg-[#10B981]/10 font-semibold text-[#10B981]"
                          : "border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:text-[#FAFAFA]"
                      }`}
                    >
                      {km} km
                    </button>
                  );
                })}
              </div>
              <input
                type="hidden"
                {...register("serviceRadiusKm", { valueAsNumber: true })}
              />
              {errors.serviceRadiusKm?.message ? (
                <p className="mt-1.5 text-xs text-[#F43F5E]">
                  {errors.serviceRadiusKm.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="nid-photo-input"
                className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
              >
                NID photo (optional)
              </label>
              {nidPhotoPreview ? (
                <div className="relative overflow-hidden rounded-xl border border-[#27272A] bg-[#121215] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={nidPhotoPreview}
                    alt="NID preview"
                    className="h-36 w-full rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Remove NID photo"
                    onClick={() => {
                      setNidPhotoPreview(null);
                      setValue("nidPhotoUrl", null);
                    }}
                    className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#27272A] bg-[#09090B]/90 text-[#FAFAFA]"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="nid-photo-input"
                  className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#27272A] bg-[#121215] px-4 py-3 text-xs font-medium text-[#A1A1AA] transition active:scale-[0.98] hover:border-[#10B981]/60 hover:text-[#FAFAFA]"
                >
                  {photoBusy ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Camera size={16} className="text-[#10B981]" />
                  )}
                  {photoBusy ? "Compressing image..." : "Upload or snap NID photo"}
                </label>
              )}
              <input
                id="nid-photo-input"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleNidPhotoChange}
                className="sr-only"
              />
            </div>
          </section>
        ) : null}

        <section className="space-y-4">
          <SectionHeading>Security</SectionHeading>
          <div>
            <PasswordField
              label="Password"
              placeholder="Min 8 chars, upper, lower, number & symbol"
              autoComplete="new-password"
              enterKeyHint="next"
              error={errors.password?.message}
              {...register("password")}
            />
            {passwordStrength ? (
              <div className="mt-2" aria-live="polite">
                <div className="flex gap-1" aria-hidden="true">
                  {[0, 1, 2].map((segment) => (
                    <span
                      key={segment}
                      className={`h-1 flex-1 rounded-full ${
                        segment < passwordStrength.score
                          ? passwordStrength.color
                          : "bg-[#27272A]"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-[#A1A1AA]">
                  Strength: {passwordStrength.label}
                </p>
              </div>
            ) : null}
          </div>

          <PasswordField
            label="Confirm password"
            placeholder="Re-enter password"
            autoComplete="new-password"
            enterKeyHint="done"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />
        </section>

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
              <LoaderCircle size={17} className="animate-spin" /> Creating account...
            </>
          ) : (
            <>
              Create Account <ArrowRight size={16} />
            </>
          )}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-[#A1A1AA]">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-medium text-[#10B981] underline decoration-[#10B981]/40 underline-offset-4"
        >
          Sign In
        </Link>
      </p>
    </section>
  );
}
