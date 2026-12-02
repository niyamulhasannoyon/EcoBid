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
import { useEffect, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch, saveSessionToken } from "@/lib/api-client";
import { DHAKA_AREA_PRESETS, SERVICE_RADII_KM } from "@/lib/constants";
import { compressImageFileToBlob, getCurrentLocation } from "@/lib/device";
import { getDashboardPathForRole } from "@/lib/geo";
import {
  registerSchema,
  type RegisterFormInput,
  type RegisterInput,
} from "@/lib/validations/auth";
import type { AuthResponse, User } from "@/types/auth";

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

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-ledger-crimson" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-ledger-ochre" };
  return { score: 3, label: "Strong", color: "bg-ledger-forest" };
}

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="border-b border-ledger-border pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ledger-muted">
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
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState("");
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsNotice, setGpsNotice] = useState("");
  const [nidPhotoPreviewUrl, setNidPhotoPreviewUrl] = useState<string | null>(
    null,
  );
  const [nidPhotoFiles, setNidPhotoFiles] = useState<{
    file: File;
    thumb: File;
  } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (nidPhotoPreviewUrl) {
        URL.revokeObjectURL(nidPhotoPreviewUrl);
      }
    };
  }, [nidPhotoPreviewUrl]);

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
      setGpsNotice(
        `GPS locked (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      );
    } catch (err) {
      setGpsNotice(
        err instanceof Error ? err.message : "Could not capture GPS location.",
      );
    } finally {
      setGpsBusy(false);
    }
  };

  const handleNidPhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (!picked) return;
    setPhotoBusy(true);
    setSubmitError("");
    try {
      const compressed = await compressImageFileToBlob(picked, 1080, 0.78);
      if (nidPhotoPreviewUrl) {
        URL.revokeObjectURL(nidPhotoPreviewUrl);
      }
      setNidPhotoPreviewUrl(URL.createObjectURL(compressed.file));
      setNidPhotoFiles(compressed);
      setValue("nidPhotoUrl", null, { shouldDirty: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to process NID photo.",
      );
    } finally {
      setPhotoBusy(false);
      event.target.value = "";
    }
  };

  const onSubmit = async (values: RegisterInput) => {
    setSubmitError("");
    try {
      // Never send base64 data URIs in registration payload
      const payload: RegisterInput = {
        ...values,
        nidPhotoUrl: null,
      };

      const { response, result } = await apiFetch<AuthResponse>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify(payload),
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

      let activeUser = result.data.user;
      const token = result.data.token;
      await saveSessionToken(token);

      // Upload NID photo securely with authenticated session token, then persist lightweight URL
      if (values.role === "RECYCLER" && nidPhotoFiles) {
        try {
          const formData = new FormData();
          formData.append("file", nidPhotoFiles.file);
          formData.append("thumb", nidPhotoFiles.thumb);
          formData.append("purpose", "nid");

          const uploadRes = await apiFetch<{ url: string; thumbUrl: string }>(
            "/api/uploads/image",
            {
              method: "POST",
              body: formData,
            },
          );

          if (uploadRes.response.ok && uploadRes.result.success && uploadRes.result.data) {
            const profileRes = await apiFetch<{ user: User }>("/api/profile", {
              method: "PATCH",
              body: JSON.stringify({
                nidPhotoUrl: uploadRes.result.data.url,
              }),
            });
            if (
              profileRes.response.ok &&
              profileRes.result.success &&
              profileRes.result.data
            ) {
              activeUser = profileRes.result.data.user;
            }
          }
        } catch {
          showToast({
            title: "Account created",
            description:
              "NID photo upload failed; you can retry later with support.",
            tone: "ochre",
          });
        }
      }

      await setSession(activeUser, token);
      router.replace(getDashboardPathForRole(activeUser.role));
    } catch {
      setSubmitError("Connection error. Check your internet and try again.");
    }
  };

  return (
    <section>
      <header className="mb-5">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ledger-ochre">
          New Account
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ledger-ink">
          Create Account
        </h1>
        <p className="mt-1 text-sm text-ledger-secondary">
          Register with your Bangladesh phone number and area.
        </p>
      </header>

      <Card className="p-4">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-ledger-secondary">
              Account role
            </legend>
            <div
              role="radiogroup"
              aria-label="Account role"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed p-1"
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
                        ? "bg-ledger-surface text-ledger-ink shadow-ledger ring-1 ring-ledger-forest"
                        : "text-ledger-secondary hover:text-ledger-ink"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold">
                        {title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-ledger-muted">
                        {subtitle}
                      </span>
                    </span>
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        selected
                          ? "bg-ledger-forest"
                          : "border border-ledger-border bg-transparent"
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

            <Button
              variant="secondary"
              size="small"
              onClick={handleUseGps}
              disabled={gpsBusy}
              className="w-full justify-center"
            >
              {gpsBusy ? (
                <LoaderCircle size={15} className="animate-spin text-ledger-forest" />
              ) : (
                <LocateFixed size={15} className="text-ledger-forest" />
              )}
              {gpsBusy
                ? "Reading GPS..."
                : typeof lat === "number" && typeof lng === "number"
                  ? "Update Current GPS"
                  : "Use Current GPS (Optional)"}
            </Button>
            {gpsNotice ? (
              <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ledger-forest">
                <Check size={13} /> {gpsNotice}
              </p>
            ) : null}
          </section>

          {role === "RECYCLER" ? (
            <section className="space-y-4">
              <SectionHeading>Business &amp; NID</SectionHeading>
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
                  className="mb-2 text-xs font-semibold text-ledger-secondary"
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
                            ? "border-ledger-forest bg-ledger-forest font-semibold text-ledger-forestInk"
                            : "border-ledger-border bg-ledger-recessed text-ledger-secondary hover:text-ledger-ink"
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
                  <p className="mt-1.5 text-xs font-medium text-ledger-crimson">
                    {errors.serviceRadiusKm.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="nid-photo-input"
                  className="mb-1.5 block text-xs font-semibold text-ledger-secondary"
                >
                  NID photo (optional)
                </label>
                {nidPhotoPreviewUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-ledger-border bg-ledger-recessed p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={nidPhotoPreviewUrl}
                      alt="NID preview"
                      className="h-36 w-full rounded-lg object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove NID photo"
                      onClick={() => {
                        URL.revokeObjectURL(nidPhotoPreviewUrl);
                        setNidPhotoPreviewUrl(null);
                        setNidPhotoFiles(null);
                        setValue("nidPhotoUrl", null);
                      }}
                      className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-lg border border-ledger-border bg-ledger-surface/95 text-ledger-ink shadow"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="nid-photo-input"
                    className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-4 py-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98] hover:border-ledger-forest/60 hover:text-ledger-ink"
                  >
                    {photoBusy ? (
                      <LoaderCircle size={16} className="animate-spin text-ledger-forest" />
                    ) : (
                      <Camera size={16} className="text-ledger-forest" />
                    )}
                    {photoBusy
                      ? "Preparing image..."
                      : "Upload or snap NID photo"}
                  </label>
                )}
                <input
                  id="nid-photo-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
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
                            : "bg-ledger-border"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-ledger-secondary">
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
              className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3.5 py-3 text-xs font-medium text-ledger-crimson"
            >
              {submitError}
            </p>
          ) : null}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? (
              <>
                <LoaderCircle size={17} className="animate-spin" /> Creating
                account...
              </>
            ) : (
              <>
                Create Account <ArrowRight size={16} />
              </>
            )}
          </Button>
        </form>
      </Card>

      <p className="mt-5 text-center text-sm text-ledger-secondary">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-semibold text-ledger-forest underline decoration-ledger-forest/40 underline-offset-4"
        >
          Sign In
        </Link>
      </p>
    </section>
  );
}
