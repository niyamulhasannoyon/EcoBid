"use client";

import {
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  LocateFixed,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import {
  PICKUP_WINDOWS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { getCategoryMeta, getPickupWindowOptions } from "@/lib/i18n";
import {
  captureCompressedPhotoFiles,
  compressImageFileToBlob,
  getCurrentLocation,
  isNativePlatform,
  triggerHaptic,
} from "@/lib/native";
import type {
  MarketRateItem,
  WasteCategory,
  WastePostItem,
} from "@/types/marketplace";

interface CreateWastePostFormProps {
  rates?: MarketRateItem[];
  onCreated?: (post: WastePostItem) => void;
}

interface PhotoSlot {
  id: string;
  previewUrl: string;
  uploadedUrl: string | null;
  uploading: boolean;
  progress: number;
}

export function CreateWastePostForm({
  rates: initialRates,
  onCreated,
}: CreateWastePostFormProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [rates, setRates] = useState<MarketRateItem[]>(initialRates ?? []);
  const [category, setCategory] = useState<WasteCategory>("PLASTIC");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [estimatedWeightKg, setEstimatedWeightKg] = useState("10");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState(user?.area ?? "");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    typeof user?.lat === "number" && typeof user?.lng === "number"
      ? { lat: user.lat, lng: user.lng }
      : null,
  );
  const [pickupWindow, setPickupWindow] = useState(PICKUP_WINDOWS[0]);
  const [photoSlots, setPhotoSlots] = useState<PhotoSlot[]>([]);
  const [createBusy, setCreateBusy] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    if (initialRates && initialRates.length > 0) {
      setRates(initialRates);
      return;
    }
    let mounted = true;
    void apiFetch<{ rates: MarketRateItem[] }>("/api/market-rates").then(
      ({ response, result }) => {
        if (mounted && response.ok && result.success && result.data) {
          setRates(result.data.rates);
        }
      },
    );
    return () => {
      mounted = false;
    };
  }, [initialRates]);

  useEffect(() => {
    if (user?.area && !area) {
      setArea(user.area);
    }
  }, [user?.area, area]);

  const adjustWeight = (delta: number) => {
    const current = Number(estimatedWeightKg);
    const base = Number.isFinite(current) && current > 0 ? current : 0;
    const next = Math.max(
      0.5,
      Math.min(5000, Math.round((base + delta) * 10) / 10),
    );
    setEstimatedWeightKg(String(next));
    void triggerHaptic("light");
  };

  const handleGpsForPost = async () => {
    setGpsBusy(true);
    setCreateError("");
    try {
      const next = await getCurrentLocation();
      setCoords(next);
      void triggerHaptic("success");
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not read GPS.");
    } finally {
      setGpsBusy(false);
    }
  };

  const uploadCompressedPair = async (pair: { file: File; thumb: File }) => {
    const slotId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const localPreview = URL.createObjectURL(pair.file);

    setPhotoSlots((prev) =>
      [
        ...prev,
        {
          id: slotId,
          previewUrl: localPreview,
          uploadedUrl: null,
          uploading: true,
          progress: 35,
        },
      ].slice(0, 3),
    );

    try {
      const formData = new FormData();
      formData.append("file", pair.file);
      formData.append("thumb", pair.thumb);
      formData.append("purpose", "posts");

      setPhotoSlots((prev) =>
        prev.map((slot) =>
          slot.id === slotId ? { ...slot, progress: 70 } : slot,
        ),
      );

      const { response, result } = await apiFetch<{
        url: string;
        thumbUrl: string;
      }>("/api/uploads/image", {
        method: "POST",
        body: formData,
      });

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.error?.message ?? "Photo upload failed.");
      }

      setPhotoSlots((prev) =>
        prev.map((slot) =>
          slot.id === slotId
            ? {
                ...slot,
                uploadedUrl: result.data?.url ?? null,
                uploading: false,
                progress: 100,
              }
            : slot,
        ),
      );
      void triggerHaptic("light");
    } catch (err) {
      URL.revokeObjectURL(localPreview);
      setPhotoSlots((prev) => prev.filter((slot) => slot.id !== slotId));
      setCreateError(
        err instanceof Error ? err.message : "Unable to upload photo.",
      );
      void triggerHaptic("error");
    }
  };

  const handleNativePhoto = async (mode: "camera" | "gallery") => {
    if (photoSlots.length >= 3) return;
    setCreateError("");
    try {
      const pair = await captureCompressedPhotoFiles(mode, 1080, 0.78);
      if (pair) {
        await uploadCompressedPair(pair);
      }
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to capture photo.",
      );
    }
  };

  const handleFileInputAdd = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setCreateError("");
    const remaining = 3 - photoSlots.length;
    try {
      const pairs = await Promise.all(
        files.slice(0, remaining).map((f) => compressImageFileToBlob(f, 1080, 0.78)),
      );
      await Promise.all(pairs.map((pair) => uploadCompressedPair(pair)));
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Invalid photo.");
    }
    e.target.value = "";
  };

  const removeSlot = (slotId: string) => {
    setPhotoSlots((prev) => {
      const target = prev.find((s) => s.id === slotId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((s) => s.id !== slotId);
    });
  };

  const anyUploading = photoSlots.some((s) => s.uploading);
  const uploadedUrls = photoSlots
    .map((s) => s.uploadedUrl)
    .filter((u): u is string => Boolean(u));

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (anyUploading) {
      setCreateError("Wait for photo uploads to finish.");
      return;
    }
    setCreateBusy(true);
    setCreateError("");
    try {
      const { response, result } = await apiFetch<{ post: WastePostItem }>(
        "/api/posts",
        {
          method: "POST",
          body: JSON.stringify({
            category,
            title,
            description,
            estimatedWeightKg: Number(estimatedWeightKg),
            photos: uploadedUrls,
            address,
            area,
            lat: coords?.lat ?? null,
            lng: coords?.lng ?? null,
            pickupWindow,
          }),
        },
      );
      if (!response.ok || !result.success || !result.data) {
        setCreateError(result.error?.message ?? "Check listing fields.");
        void triggerHaptic("error");
        return;
      }
      void triggerHaptic("success");
      showToast({
        title: "Listing published",
        description: "Nearby verified recyclers can now bid.",
      });
      if (onCreated) {
        onCreated(result.data.post);
      } else {
        router.push(`/dashboard/household/posts/${result.data.post.id}`);
      }
    } catch {
      setCreateError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setCreateBusy(false);
    }
  };

  const selectedCategoryRate = rates.find((r) => r.category === category);
  const selectedMeta = WASTE_CATEGORY_META[category];
  const selectedLocMeta = getCategoryMeta(category, lang);
  const pickupOptions = getPickupWindowOptions(lang);
  const minRate = selectedCategoryRate?.minPriceBdt ?? selectedMeta.defaultMin;
  const maxRate = selectedCategoryRate?.maxPriceBdt ?? selectedMeta.defaultMax;
  const parsedWeight = Number(estimatedWeightKg);
  const validWeight = Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 0;
  const estMinTotal = Math.round(validWeight * minRate);
  const estMaxTotal = Math.round(validWeight * maxRate);
  const nativeMode = isNativePlatform();

  return (
    <form onSubmit={handleCreatePost} className="space-y-3">
      {/* Category Selector Card */}
      <section className="rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ledger-secondary">
            {t.household.selectCategory}
          </span>
          <span className="rounded-full bg-ledger-forest/10 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ledger-accentInk">
            ৳{minRate}–{maxRate}
            {t.common.perKg}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WASTE_CATEGORIES.map((cat) => {
            const selected = category === cat;
            const meta = WASTE_CATEGORY_META[cat];
            const locMeta = getCategoryMeta(cat, lang);
            const rate = rates.find((r) => r.category === cat);
            const cMin = rate?.minPriceBdt ?? meta.defaultMin;
            const cMax = rate?.maxPriceBdt ?? meta.defaultMax;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  void triggerHaptic("light");
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                  selected
                    ? "border-ledger-ink bg-ledger-ink text-ledger-canvas shadow-sm"
                    : "border-ledger-border bg-ledger-recessed text-ledger-ink hover:bg-ledger-canvas"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.swatchColor }}
                />
                <span className="text-xs font-semibold leading-none">
                  {locMeta.short}
                </span>
                <span
                  className={`font-mono text-[10px] tabular-nums leading-none ${
                    selected ? "text-ledger-canvas/75" : "text-ledger-muted"
                  }`}
                >
                  ৳{cMin}–{cMax}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-2 truncate text-[11px] text-ledger-muted">
          {selectedLocMeta.examples}
        </p>
      </section>

      {/* Item Details & Weight Card */}
      <section className="space-y-2.5 rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
        <div className="space-y-1">
          <label
            htmlFor="post-title"
            className="block text-xs font-semibold text-ledger-secondary"
          >
            {t.household.titleLabel}
          </label>
          <input
            id="post-title"
            name="title"
            required
            placeholder={t.household.titlePlaceholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 text-sm text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="post-description"
            className="block text-xs font-semibold text-ledger-secondary"
          >
            {t.household.descriptionLabel}
          </label>
          <textarea
            id="post-description"
            name="description"
            required
            rows={2}
            placeholder={t.household.descriptionPlaceholder}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[60px] w-full resize-none rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 py-2 text-sm text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
          />
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="post-weight"
              className="text-xs font-semibold text-ledger-secondary"
            >
              {t.household.weightLabel}
            </label>
            {validWeight > 0 ? (
              <span className="font-mono text-[11px] font-semibold tabular-nums text-ledger-accentInk">
                Est. ৳{estMinTotal.toLocaleString()}–{estMaxTotal.toLocaleString()}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustWeight(-1)}
              aria-label="Decrease weight by 1 kg"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95"
            >
              <Minus size={13} /> 1
            </button>
            <div className="relative flex items-center">
              <input
                id="post-weight"
                name="estimatedWeightKg"
                type="number"
                step="0.5"
                min="0.5"
                required
                inputMode="decimal"
                value={estimatedWeightKg}
                onChange={(e) => setEstimatedWeightKg(e.target.value)}
                className="h-10 w-full rounded-xl border border-ledger-border bg-ledger-recessed/70 pl-3 pr-8 font-mono text-sm font-bold tabular-nums text-ledger-ink outline-none transition focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
              />
              <span className="pointer-events-none absolute right-2.5 text-xs font-medium text-ledger-muted">
                kg
              </span>
            </div>
            <button
              type="button"
              onClick={() => adjustWeight(1)}
              aria-label="Increase weight by 1 kg"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95"
            >
              <Plus size={13} /> 1
            </button>
            <button
              type="button"
              onClick={() => adjustWeight(5)}
              aria-label="Increase weight by 5 kg"
              className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95"
            >
              <Plus size={13} /> 5
            </button>
          </div>
        </div>
      </section>

      {/* Pickup & Location Card */}
      <section className="space-y-2.5 rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-ledger-secondary">
            {t.household.pickupWindowLabel}
          </p>
          <div
            role="radiogroup"
            aria-label={t.household.pickupWindowLabel}
            className="grid grid-cols-2 gap-1.5"
          >
            {pickupOptions.map((opt) => {
              const selected = pickupWindow === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setPickupWindow(opt.value);
                    void triggerHaptic("light");
                  }}
                  className={`flex min-h-[36px] items-center justify-between gap-1 rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                    selected
                      ? "border-ledger-ink bg-ledger-ink text-ledger-canvas"
                      : "border-ledger-border bg-ledger-recessed text-ledger-ink hover:bg-ledger-canvas"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected ? <Check size={12} className="shrink-0" /> : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="post-address"
            className="block text-xs font-semibold text-ledger-secondary"
          >
            {t.auth.address}
          </label>
          <input
            id="post-address"
            name="address"
            required
            autoComplete="street-address"
            placeholder={t.auth.addressPlaceholder}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="h-10 w-full rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 text-sm text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="post-area"
              className="text-xs font-semibold text-ledger-secondary"
            >
              {t.auth.area}
            </label>
            {coords ? (
              <span className="font-mono text-[10px] text-ledger-accentInk">
                {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-[1fr_auto] items-center gap-1.5">
            <input
              id="post-area"
              name="area"
              required
              placeholder="Dhanmondi, Dhaka"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="h-10 w-full rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 text-sm text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
            />
            <button
              type="button"
              onClick={handleGpsForPost}
              disabled={gpsBusy}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
                coords
                  ? "border-ledger-forest/40 bg-ledger-forest/10 text-ledger-accentInk"
                  : "border-ledger-border bg-ledger-recessed text-ledger-ink hover:bg-ledger-canvas"
              }`}
            >
              {gpsBusy ? (
                <LoaderCircle size={14} className="animate-spin text-ledger-forest" />
              ) : (
                <LocateFixed size={14} />
              )}
              <span>{coords ? "GPS ✓" : "GPS"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Photos Card */}
      <section className="rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-ledger-secondary">
            Photos ({photoSlots.length}/3)
          </span>
          <span className="text-[11px] text-ledger-muted">Optional</span>
        </div>

        {photoSlots.length > 0 ? (
          <div className="mb-2 grid grid-cols-3 gap-2">
            {photoSlots.map((slot, idx) => (
              <div
                key={slot.id}
                className="eco-pop relative overflow-hidden rounded-xl border border-ledger-border bg-ledger-recessed"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slot.previewUrl}
                  alt={`Waste preview ${idx + 1}`}
                  className={`h-16 w-full object-cover ${
                    slot.uploading ? "opacity-60" : ""
                  }`}
                />
                {slot.uploading ? (
                  <div className="absolute inset-x-1 bottom-1 rounded bg-ledger-ink/80 px-1 py-0.5 text-center">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                      <div
                        className="h-full bg-[#FAF9F6] transition-all"
                        style={{ width: `${slot.progress}%` }}
                      />
                    </div>
                  </div>
                ) : null}
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => removeSlot(slot.id)}
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md border border-ledger-border bg-ledger-surface/95 text-ledger-ink shadow"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {photoSlots.length < 3 ? (
          nativeMode ? (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={anyUploading}
                onClick={() => void handleNativePhoto("camera")}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95 disabled:opacity-50"
              >
                {anyUploading ? (
                  <LoaderCircle size={14} className="animate-spin text-ledger-forest" />
                ) : (
                  <Camera size={14} className="text-ledger-forest" />
                )}
                Camera
              </button>
              <button
                type="button"
                disabled={anyUploading}
                onClick={() => void handleNativePhoto("gallery")}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95 disabled:opacity-50"
              >
                <ImagePlus size={14} className="text-ledger-forest" />
                Gallery
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98] hover:border-ledger-forest/60 hover:text-ledger-ink">
                <Camera size={14} className="text-ledger-forest" />
                Camera
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  capture="environment"
                  onChange={handleFileInputAdd}
                  className="sr-only"
                />
              </label>
              <label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98] hover:border-ledger-forest/60 hover:text-ledger-ink">
                <ImagePlus size={14} className="text-ledger-forest" />
                Gallery
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  multiple
                  onChange={handleFileInputAdd}
                  className="sr-only"
                />
              </label>
            </div>
          )
        ) : null}
      </section>

      {createError ? (
        <p
          role="alert"
          className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2 text-xs font-medium text-ledger-crimson"
        >
          {createError}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={createBusy || anyUploading}
        className="w-full"
      >
        {createBusy ? (
          <>
            <LoaderCircle size={17} className="animate-spin" />{" "}
            {t.household.publishing}
          </>
        ) : anyUploading ? (
          <>
            <LoaderCircle size={17} className="animate-spin" />{" "}
            {t.common.loading}
          </>
        ) : validWeight > 0 ? (
          `${t.household.publishPost} · ~৳${estMinTotal.toLocaleString()}–${estMaxTotal.toLocaleString()}`
        ) : (
          t.household.publishPost
        )}
      </Button>
    </form>
  );
}
