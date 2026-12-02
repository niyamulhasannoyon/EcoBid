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
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch, saveSessionToken } from "@/lib/api-client";
import { DHAKA_AREA_PRESETS, SERVICE_RADII_KM } from "@/lib/constants";
import { compressImageFileToBlob, getCurrentLocation } from "@/lib/device";
import { getDashboardPathForRole } from "@/lib/geo";
import { triggerHaptic } from "@/lib/native";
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

export function RegisterForm({
  initialRole,
}: {
  initialRole: RegistrationRole;
}) {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState("");
  const [errorShakeKey, setErrorShakeKey] = useState(0);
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
        setErrorShakeKey((k) => k + 1);
        void triggerHaptic("error");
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
      setErrorShakeKey((k) => k + 1);
      void triggerHaptic("error");
    }
  };

  const onInvalid = () => {
    void triggerHaptic("error");
  };

  return (
    <section>
      <header className="mb-5">
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.03em] text-ledger-ink">
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-ledger-secondary">
          Join EcoBid to sell sorted scrap or bid on local pickups.
        </p>
      </header>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold text-ledger-secondary">
            I want to
          </legend>
          <div
            role="radiogroup"
            aria-label="Account role"
            className="rounded-xl border border-ledger-border bg-ledger-recessed p-1"
          >
            <div className="relative grid grid-cols-2">
              <span
                aria-hidden="true"
                style={{
                  transform:
                    role === "RECYCLER" ? "translateX(100%)" : "translateX(0%)",
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 rounded-lg bg-ledger-surface shadow-ledger ring-1 ring-ledger-forest transition-transform duration-200"
              />
              {roles.map(({ value, title, subtitle }) => {
                const selected = role === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      void triggerHaptic("light");
                      setValue("role", value, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });
                    }}
                    className={`relative z-10 flex min-h-[50px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors duration-150 active:scale-[0.98] ${
                      selected
                        ? "text-ledger-ink"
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
                      className={`h-2.5 w-2.5 shrink-0 rounded-full transition-colors duration-150 ${
                        selected
                          ? "bg-ledger-forest"
                          : "border border-ledger-border bg-transparent"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
          <input type="hidden" {...register("role")} />
        </fieldset>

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

        <div className="space-y-2.5">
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
              <span className="relative inline-flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="eco-dot-pulse absolute -inset-1 rounded-full bg-ledger-forest/20"
                />
                <LoaderCircle size={15} className="relative animate-spin text-ledger-forest" />
              </span>
            ) : (
              <LocateFixed size={15} className="text-ledger-forest" />
            )}
            {gpsBusy
              ? "Reading GPS..."
              : typeof lat === "number" && typeof lng === "number"
                ? "Update current GPS"
                : "Use current GPS (optional)"}
          </Button>
          {gpsNotice ? (
            <p
              key={gpsNotice}
              className="eco-pop flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ledger-forest"
            >
              <Check size={13} /> {gpsNotice}
            </p>
          ) : null}
        </div>

        {role === "RECYCLER" ? (
          <div className="eco-fade-up space-y-4 border-t border-ledger-border pt-4">
            <p className="text-xs font-semibold text-ledger-ink">
              Business &amp; NID verification
            </p>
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
                      className={`min-h-[44px] rounded-xl border font-mono text-xs tabular-nums transition active:scale-[0.98] ${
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
                  className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-4 py-3 text-xs font-semibold text-ledger-secondary transition hover:border-ledger-forest/60 hover:text-ledger-ink active:scale-[0.98]"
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
          </div>
        ) : null}

        <div className="space-y-4 border-t border-ledger-border pt-4">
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
                  {[0, 1, 2].map((segment) => {
                    const filled = segment < passwordStrength.score;
                    return (
                      <span
                        key={segment}
                        className="relative h-1 flex-1 overflow-hidden rounded-full bg-ledger-border"
                      >
                        <span
                          style={{
                            transform: filled ? "scaleX(1)" : "scaleX(0)",
                          }}
                          className={`block h-full w-full origin-left rounded-full transition-transform duration-200 ${passwordStrength.color}`}
                        />
                      </span>
                    );
                  })}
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
          disabled={isSubmitting}
          className="group h-[52px] w-full rounded-xl text-[15px]"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle size={17} className="animate-spin" /> Creating
              account...
            </>
          ) : (
            <>
              Create account{" "}
              <ArrowRight
                size={17}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ledger-secondary">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-ledger-forest hover:underline"
        >
          Sign in
        </Link>
      </p>
    </section>
  );
}
