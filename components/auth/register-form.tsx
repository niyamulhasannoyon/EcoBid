"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  CreditCard,
  Home,
  LoaderCircle,
  LocateFixed,
  Lock,
  Mail,
  MapPin,
  Phone,
  Recycle,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordField } from "@/components/auth/password-field";
import { PasswordStrength } from "@/components/auth/password-strength";
import { RoleCard } from "@/components/auth/role-card";
import { StepProgress } from "@/components/auth/step-progress";
import { useLanguage } from "@/components/i18n/language-provider";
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

type RegistrationRole = "HOUSEHOLD" | "COLLECTOR";

const QUICK_AREAS = DHAKA_AREA_PRESETS.slice(0, 6);

const HOUSEHOLD_STEPS = ["Account", "Location", "Security"];
const COLLECTOR_STEPS = ["Account", "Location", "Verification", "Security"];

function getStepForField(
  field: keyof RegisterInput,
  role: RegistrationRole,
): number {
  if (field === "fullName" || field === "phone" || field === "email" || field === "role") {
    return 1;
  }
  if (field === "area" || field === "lat" || field === "lng") {
    return 2;
  }
  if (
    role === "COLLECTOR" &&
    (field === "businessName" ||
      field === "nidNumber" ||
      field === "serviceRadiusKm" ||
      field === "vehicleType" ||
      field === "nidPhotoUrl")
  ) {
    return 3;
  }
  return role === "COLLECTOR" ? 4 : 3;
}

export function RegisterForm({
  initialRole,
}: {
  initialRole: RegistrationRole;
}) {
  const router = useRouter();
  const { setSession } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const containerRef = useRef<HTMLElement>(null);

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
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
  const [isSuccess, setIsSuccess] = useState(false);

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
    trigger,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput, unknown, RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    shouldUnregister: false,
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
      vehicleType: "VAN",
    },
  });

  const role = watch("role");
  const fullName = watch("fullName");
  const phone = watch("phone");
  const area = watch("area");
  const businessName = watch("businessName");
  const nidNumber = watch("nidNumber");
  const password = watch("password") ?? "";
  const selectedRadius = watch("serviceRadiusKm");
  const lat = watch("lat");
  const lng = watch("lng");

  const stepLabels =
    role === "COLLECTOR"
      ? lang === "bn"
        ? ["অ্যাকাউন্ট", "এলাকা", "যাচাই", "নিরাপত্তা"]
        : COLLECTOR_STEPS
      : lang === "bn"
        ? ["অ্যাকাউন্ট", "এলাকা", "নিরাপত্তা"]
        : HOUSEHOLD_STEPS;
  const totalSteps = stepLabels.length;
  const isFinalStep = step === totalSteps;
  const isVerificationStep = role === "COLLECTOR" && step === 3;
  const isSecurityStep = step === totalSteps;

  const scrollToTop = () => {
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleUseGps = async () => {
    setGpsBusy(true);
    setGpsNotice("");
    try {
      const coords = await getCurrentLocation();
      setValue("lat", coords.lat, { shouldDirty: true });
      setValue("lng", coords.lng, { shouldDirty: true });
      void triggerHaptic("success");
      setGpsNotice(
        `GPS locked (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      );
    } catch (err) {
      void triggerHaptic("error");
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
      void triggerHaptic("light");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to process NID photo.",
      );
      void triggerHaptic("error");
    } finally {
      setPhotoBusy(false);
      event.target.value = "";
    }
  };

  const handleNextStep = async () => {
    setSubmitError("");
    let fieldsToValidate: (keyof RegisterFormInput)[] = [];

    if (step === 1) {
      fieldsToValidate = ["fullName", "phone", "email"];
    } else if (step === 2) {
      fieldsToValidate = ["area"];
    } else if (isVerificationStep) {
      fieldsToValidate = ["businessName", "nidNumber", "serviceRadiusKm"];
    }

    const valid = await trigger(fieldsToValidate, { shouldFocus: true });
    if (!valid) {
      void triggerHaptic("error");
      return;
    }

    void triggerHaptic("light");
    setDirection("forward");
    setStep((prev) => Math.min(totalSteps, prev + 1));
    scrollToTop();
  };

  const handlePrevStep = () => {
    setSubmitError("");
    void triggerHaptic("light");
    setDirection("backward");
    setStep((prev) => Math.max(1, prev - 1));
    scrollToTop();
  };

  const jumpToStep = (targetStep: number) => {
    if (targetStep === step) return;
    setDirection(targetStep < step ? "backward" : "forward");
    setStep(targetStep);
    void triggerHaptic("light");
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
        let earliestErrorStep: number | null = null;
        if (result.error?.fieldErrors) {
          Object.entries(result.error.fieldErrors).forEach(([name, messages]) => {
            if (messages?.[0]) {
              const fieldName = name as keyof RegisterInput;
              setError(fieldName, {
                type: "server",
                message: messages[0],
              });
              const target = getStepForField(fieldName, values.role);
              earliestErrorStep =
                earliestErrorStep === null
                  ? target
                  : Math.min(earliestErrorStep, target);
            }
          });
        }
        if (earliestErrorStep !== null && earliestErrorStep !== step) {
          setDirection(earliestErrorStep < step ? "backward" : "forward");
          setStep(earliestErrorStep);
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
      if (values.role === "COLLECTOR" && nidPhotoFiles) {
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

      setIsSuccess(true);
      void triggerHaptic("success");
      await setSession(activeUser, token);
      window.setTimeout(() => {
        router.replace(getDashboardPathForRole(activeUser.role));
      }, 650);
    } catch {
      setSubmitError("Connection error. Check your internet and try again.");
      setErrorShakeKey((k) => k + 1);
      void triggerHaptic("error");
    }
  };

  const onInvalid = () => {
    void triggerHaptic("error");
  };

  if (isSuccess) {
    return (
      <section className="eco-fade-up flex flex-col items-center py-10 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-ledger-forest/15 text-ledger-accentInk">
          <svg
            width="34"
            height="34"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="eco-check-stroke"
            />
          </svg>
        </div>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ledger-ink">
          Account created
        </h1>
        <p className="mt-2 max-w-xs text-sm text-ledger-secondary">
          {role === "COLLECTOR"
            ? "Your profile is ready. ReValue is reviewing your NID details while taking you to your dashboard."
            : "Welcome to ReValue. Taking you to your household dashboard now."}
        </p>
      </section>
    );
  }

  const stepAnimClass =
    direction === "forward" ? "eco-step-forward" : "eco-step-backward";

  return (
    <section ref={containerRef} className="eco-fade-up">
      <div className="mb-3">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ledger-ink">
          {t.auth.registerTitle}
        </h1>
      </div>

      <StepProgress
        currentStep={step}
        totalSteps={totalSteps}
        stepLabels={stepLabels}
      />

      <form
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        className="mt-4 space-y-5"
        noValidate
      >
        {/* Keep role & hidden numeric fields registered across steps */}
        <input type="hidden" {...register("role")} />
        <input
          type="hidden"
          {...register("serviceRadiusKm", { valueAsNumber: true })}
        />

        {step === 1 ? (
          <div key="step-1" className={`${stepAnimClass} space-y-4`}>
            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-ledger-secondary">
                {t.auth.roleSelectTitle}
              </legend>
              <div
                role="radiogroup"
                aria-label={t.auth.roleSelectTitle}
                className="grid grid-cols-2 gap-3"
              >
                <RoleCard
                  title={t.roles.HOUSEHOLD}
                  benefit={t.auth.householdRoleDesc}
                  icon={Home}
                  selected={role === "HOUSEHOLD"}
                  onSelect={() => {
                    void triggerHaptic("light");
                    setValue("role", "HOUSEHOLD", {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                  }}
                />
                <RoleCard
                  title={t.roles.COLLECTOR}
                  benefit={t.auth.recyclerRoleDesc}
                  icon={Recycle}
                  selected={role === "COLLECTOR"}
                  onSelect={() => {
                    void triggerHaptic("light");
                    setValue("role", "COLLECTOR", {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                  }}
                />
              </div>
            </fieldset>

            <Field
              label={t.auth.fullName}
              floatingLabel
              leadingIcon={<UserRound size={17} />}
              autoComplete="name"
              enterKeyHint="next"
              error={errors.fullName?.message}
              {...register("fullName")}
            />

            <Field
              label={t.auth.phone}
              floatingLabel
              type="tel"
              leadingIcon={<Phone size={17} />}
              inputMode="tel"
              autoComplete="tel"
              enterKeyHint="next"
              error={errors.phone?.message}
              {...register("phone")}
            />

            <Field
              label={t.auth.emailOptional}
              floatingLabel
              type="email"
              leadingIcon={<Mail size={17} />}
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              error={errors.email?.message}
              {...register("email")}
            />
          </div>
        ) : null}

        {step === 2 ? (
          <div key="step-2" className={`${stepAnimClass} space-y-4`}>
            <Field
              label={t.auth.area}
              floatingLabel
              leadingIcon={<MapPin size={17} />}
              list="dhaka-area-presets"
              autoComplete="street-address"
              enterKeyHint="done"
              error={errors.area?.message}
              {...register("area")}
            />
            <datalist id="dhaka-area-presets">
              {DHAKA_AREA_PRESETS.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>

            <div>
              <p className="mb-2 text-[11px] font-semibold text-ledger-muted">
                Popular Dhaka areas
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AREAS.map((preset) => {
                  const selected = area === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        void triggerHaptic("light");
                        setValue("area", preset, {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                      }}
                      className={`min-h-[36px] rounded-full border px-3 text-xs font-medium transition active:scale-[0.97] ${
                        selected
                          ? "border-ledger-forest bg-ledger-forest/10 font-semibold text-ledger-accentInk"
                          : "border-ledger-border bg-ledger-recessed/70 text-ledger-secondary hover:border-ledger-forest/30 hover:text-ledger-ink"
                      }`}
                    >
                      {preset.replace(", Dhaka", "")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-ledger-border bg-ledger-recessed/55 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-ledger-ink">
                    Exact GPS (optional)
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={handleUseGps}
                  disabled={gpsBusy}
                  className="shrink-0"
                >
                  {gpsBusy ? (
                    <LoaderCircle
                      size={14}
                      className="animate-spin text-ledger-accentInk"
                    />
                  ) : (
                    <LocateFixed size={14} className="text-ledger-accentInk" />
                  )}
                  {gpsBusy
                    ? "Reading..."
                    : typeof lat === "number" && typeof lng === "number"
                      ? "Update GPS"
                      : "Use my location"}
                </Button>
              </div>
              {gpsNotice ? (
                <p className="mt-2.5 flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ledger-accentInk">
                  <Check size={13} aria-hidden="true" />
                  <span>{gpsNotice}</span>
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {isVerificationStep ? (
          <div key="step-3-collector" className={`${stepAnimClass} space-y-4`}>
            <div className="flex items-start gap-2.5 rounded-2xl border border-ledger-glassBorder bg-ledger-forest/5 p-3.5 text-xs text-ledger-ink">
              <ShieldCheck
                size={18}
                className="mt-0.5 shrink-0 text-ledger-accentInk"
                aria-hidden="true"
              />
              <p className="font-semibold">
                {lang === "bn"
                  ? "পিকআপ গ্রহণ করার আগে এনআইডি যাচাই করা হবে।"
                  : "NID is reviewed before you can accept pickups."}
              </p>
            </div>

            <Field
              label={t.auth.businessName}
              floatingLabel
              leadingIcon={<Building2 size={17} />}
              autoComplete="organization"
              enterKeyHint="next"
              error={errors.businessName?.message}
              {...register("businessName")}
            />

            <Field
              label={t.auth.nidNumber}
              floatingLabel
              leadingIcon={<CreditCard size={17} />}
              inputMode="numeric"
              enterKeyHint="next"
              error={errors.nidNumber?.message}
              {...register("nidNumber")}
            />

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p
                  id="service-radius-label"
                  className="text-xs font-semibold text-ledger-secondary"
                >
                  {t.auth.serviceRadius}
                </p>
                <span className="font-mono text-xs font-bold tabular-nums text-ledger-accentInk">
                  {Number(selectedRadius)} km
                </span>
              </div>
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
                      onClick={() => {
                        void triggerHaptic("light");
                        setValue("serviceRadiusKm", km, {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                      }}
                      className={`min-h-[46px] rounded-xl border font-mono text-xs tabular-nums transition active:scale-[0.98] ${
                        selected
                          ? "border-ledger-forest bg-ledger-forest font-semibold text-ledger-forestInk shadow-soft"
                          : "border-ledger-border bg-ledger-recessed/70 text-ledger-secondary hover:border-ledger-forest/35 hover:text-ledger-ink"
                      }`}
                    >
                      {km} km
                    </button>
                  );
                })}
              </div>
              {errors.serviceRadiusKm?.message ? (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-ledger-crimson"
                >
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{errors.serviceRadiusKm.message}</span>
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
                <div className="relative overflow-hidden rounded-2xl border border-ledger-border bg-ledger-recessed p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={nidPhotoPreviewUrl}
                    alt="NID preview"
                    className="h-36 w-full rounded-xl object-cover"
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
                    className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl border border-ledger-border bg-ledger-surface/95 text-ledger-ink shadow"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="nid-photo-input"
                  className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-ledger-border bg-ledger-recessed/70 px-4 py-3 text-xs font-semibold text-ledger-secondary transition hover:border-ledger-forest/50 hover:bg-ledger-surface hover:text-ledger-ink active:scale-[0.98]"
                >
                  {photoBusy ? (
                    <LoaderCircle
                      size={16}
                      className="animate-spin text-ledger-accentInk"
                    />
                  ) : (
                    <Camera size={16} className="text-ledger-accentInk" />
                  )}
                  {photoBusy
                    ? "Compressing image..."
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

        {isSecurityStep ? (
          <div key="step-security" className={`${stepAnimClass} space-y-4`}>
            <div>
              <PasswordField
                label={t.auth.password}
                floatingLabel
                leadingIcon={<Lock size={17} />}
                autoComplete="new-password"
                enterKeyHint="next"
                error={errors.password?.message}
                {...register("password")}
              />
              <PasswordStrength password={password} />
            </div>

            <PasswordField
              label={t.auth.confirmPassword}
              floatingLabel
              leadingIcon={<Lock size={17} />}
              autoComplete="new-password"
              enterKeyHint="done"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />

            {/* Pre-submit summary */}
            <div className="rounded-2xl border border-ledger-border bg-ledger-recessed/55 p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold text-ledger-ink">
                  {lang === "bn" ? "তথ্যের সারসংক্ষেপ" : "Profile summary"}
                </span>
                <button
                  type="button"
                  onClick={() => jumpToStep(1)}
                  className="font-semibold text-ledger-accentInk hover:underline"
                >
                  {t.common.edit}
                </button>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                <div>
                  <dt className="text-ledger-muted">
                    {lang === "bn" ? "ভূমিকা" : "Role"}
                  </dt>
                  <dd className="font-semibold text-ledger-ink">
                    {role === "COLLECTOR" ? t.roles.COLLECTOR : t.roles.HOUSEHOLD}
                  </dd>
                </div>
                <div>
                  <dt className="text-ledger-muted">{t.auth.fullName}</dt>
                  <dd className="truncate font-semibold text-ledger-ink">
                    {fullName || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-ledger-muted">
                    {lang === "bn" ? "মোবাইল" : "Phone"}
                  </dt>
                  <dd className="font-mono font-semibold text-ledger-ink">
                    {phone || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-ledger-muted">{t.auth.area}</dt>
                  <dd className="truncate font-semibold text-ledger-ink">
                    {area || "—"}
                  </dd>
                </div>
                {role === "COLLECTOR" ? (
                  <>
                    <div>
                      <dt className="text-ledger-muted">Business</dt>
                      <dd className="truncate font-semibold text-ledger-ink">
                        {businessName || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ledger-muted">NID &amp; radius</dt>
                      <dd className="truncate font-mono font-semibold text-ledger-ink">
                        {nidNumber ? `***${nidNumber.slice(-4)}` : "—"} ·{" "}
                        {Number(selectedRadius)} km
                      </dd>
                    </div>
                  </>
                ) : null}
              </dl>
            </div>
          </div>
        ) : null}

        {submitError ? (
          <div
            key={errorShakeKey}
            role="alert"
            className="eco-shake flex items-start gap-2.5 rounded-2xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3.5 py-3 text-xs font-medium text-ledger-crimson"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        ) : null}

        <div className="flex items-center gap-2.5 pt-1">
          {step > 1 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={handlePrevStep}
              disabled={isSubmitting}
              className="h-[52px] shrink-0 px-4"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              {t.common.back}
            </Button>
          ) : null}

          {isFinalStep ? (
            <Button
              type="submit"
              shimmer
              disabled={isSubmitting}
              className="group h-[52px] flex-1 text-[15px]"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />{" "}
                  {t.auth.creatingAccount}
                </>
              ) : (
                <>
                  {t.common.createAccount}
                  <ArrowRight
                    size={17}
                    className="transition-transform duration-150 group-hover:translate-x-0.5"
                  />
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              shimmer
              onClick={handleNextStep}
              className="group h-[52px] flex-1 text-[15px]"
            >
              {t.common.next}
              <ArrowRight
                size={17}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </Button>
          )}
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-ledger-secondary">
        {t.auth.alreadyHaveAccount}{" "}
        <Link
          href="/login"
          className="font-bold text-ledger-accentInk hover:underline"
        >
          {t.common.signIn}
        </Link>
      </p>
    </section>
  );
}
