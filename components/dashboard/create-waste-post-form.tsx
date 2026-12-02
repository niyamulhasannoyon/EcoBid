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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, TextareaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import {
  PICKUP_WINDOWS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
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
  const [weightPopKey, setWeightPopKey] = useState(0);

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
    setWeightPopKey((k) => k + 1);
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
  const nativeMode = isNativePlatform();

  return (
    <form onSubmit={handleCreatePost} className="space-y-5">
      <Card className="p-4">
        <p className="mb-2.5 text-xs font-semibold text-ledger-secondary">
          Waste category
        </p>
        <div className="grid grid-cols-2 gap-2">
          {WASTE_CATEGORIES.map((cat) => {
            const selected = category === cat;
            const meta = WASTE_CATEGORY_META[cat];
            const rate = rates.find((r) => r.category === cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  void triggerHaptic("light");
                }}
                className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                  selected
                    ? "scale-[1.02] border-ledger-forest bg-ledger-forest/10 ring-1 ring-ledger-forest"
                    : "border-ledger-border bg-ledger-recessed/60 hover:bg-ledger-recessed"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.swatchColor }}
                  />
                  <span
                    className={`text-xs font-bold ${
                      selected ? "text-ledger-forest" : "text-ledger-ink"
                    }`}
                  >
                    {meta.shortLabel}
                  </span>
                </span>
                <span className="mt-0.5 font-mono text-[11px] tabular-nums text-ledger-secondary">
                  ৳{rate?.minPriceBdt ?? meta.defaultMin}–
                  {rate?.maxPriceBdt ?? meta.defaultMax}/kg
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[11px] text-ledger-muted">
          Examples: {WASTE_CATEGORY_META[category].examples}
          {selectedCategoryRate
            ? ` · Ref: ৳${selectedCategoryRate.minPriceBdt}–${selectedCategoryRate.maxPriceBdt}/kg`
            : ""}
        </p>
      </Card>

      <Card className="space-y-4 p-4">
        <Field
          label="Listing title"
          name="title"
          required
          placeholder="e.g. Clean sorted PET bottles"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <TextareaField
          label="Item description & condition"
          name="description"
          required
          placeholder="Dry, sorted, tied in 2 sacks..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="relative space-y-2">
          <span
            key={weightPopKey}
            className="eco-value-pop pointer-events-none absolute right-0 top-0 inline-block rounded-md bg-ledger-forest/10 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-ledger-forest"
          >
            {estimatedWeightKg || "0"} kg
          </span>
          <Field
            label="Estimated weight (kg)"
            name="estimatedWeightKg"
            type="number"
            step="0.5"
            min="0.5"
            required
            inputMode="decimal"
            inputClassName="font-mono font-semibold tabular-nums"
            value={estimatedWeightKg}
            onChange={(e) => setEstimatedWeightKg(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-2">
            <Button
              size="small"
              variant="secondary"
              onClick={() => adjustWeight(-1)}
              aria-label="Decrease weight by 1 kg"
            >
              <Minus size={14} /> 1 kg
            </Button>
            <Button
              size="small"
              variant="secondary"
              onClick={() => adjustWeight(1)}
              aria-label="Increase weight by 1 kg"
            >
              <Plus size={14} /> 1 kg
            </Button>
            <Button
              size="small"
              variant="secondary"
              onClick={() => adjustWeight(5)}
              aria-label="Increase weight by 5 kg"
            >
              <Plus size={14} /> 5 kg
            </Button>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-ledger-secondary">
            Pickup time window
          </p>
          <div
            role="radiogroup"
            aria-label="Pickup time window"
            className="grid grid-cols-2 gap-2"
          >
            {PICKUP_WINDOWS.map((win) => {
              const selected = pickupWindow === win;
              return (
                <button
                  key={win}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setPickupWindow(win);
                    void triggerHaptic("light");
                  }}
                  className={`flex min-h-[48px] items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                    selected
                      ? "scale-[1.02] border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                      : "border-ledger-border bg-ledger-recessed text-ledger-ink hover:bg-ledger-recessed/80"
                  }`}
                >
                  <span className="leading-snug">{win}</span>
                  {selected ? <Check size={14} className="shrink-0" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-4">
        <Field
          label="Pickup address (House / Road / Flat)"
          name="address"
          required
          autoComplete="street-address"
          placeholder="House 14, Road 6/A"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />

        <Field
          label="Area / Thana"
          name="area"
          required
          placeholder="Dhanmondi, Dhaka"
          value={area}
          onChange={(e) => setArea(e.target.value)}
        />

        <Button
          variant="secondary"
          size="small"
          onClick={handleGpsForPost}
          disabled={gpsBusy}
          className="w-full"
        >
          {gpsBusy ? (
            <LoaderCircle size={15} className="animate-spin text-ledger-forest" />
          ) : (
            <LocateFixed size={15} className="text-ledger-forest" />
          )}
          {coords
            ? `GPS Attached (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
            : "Capture GPS Location"}
        </Button>

        <div>
          <p className="mb-2 text-xs font-semibold text-ledger-secondary">
            Waste photos ({photoSlots.length}/3)
          </p>
          {photoSlots.length > 0 ? (
            <div className="mb-2.5 grid grid-cols-3 gap-2">
              {photoSlots.map((slot, idx) => (
                <div
                  key={slot.id}
                  className="eco-pop relative overflow-hidden rounded-xl border border-ledger-border bg-ledger-recessed"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slot.previewUrl}
                    alt={`Waste preview ${idx + 1}`}
                    className={`h-24 w-full object-cover ${
                      slot.uploading ? "opacity-60" : ""
                    }`}
                  />
                  {slot.uploading ? (
                    <div className="absolute inset-x-1 bottom-1 rounded-md bg-ledger-ink/80 px-1.5 py-1 text-center">
                      <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                        <div
                          className="h-full bg-[#FAF9F6] transition-all"
                          style={{ width: `${slot.progress}%` }}
                        />
                      </div>
                      <span className="mt-0.5 block font-mono text-[9px] text-[#FAF9F6]">
                        Uploading...
                      </span>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => removeSlot(slot.id)}
                    className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg border border-ledger-border bg-ledger-surface/95 text-ledger-ink shadow"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {photoSlots.length < 3 ? (
            nativeMode ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="small"
                  disabled={anyUploading}
                  onClick={() => void handleNativePhoto("camera")}
                >
                  {anyUploading ? (
                    <LoaderCircle size={15} className="animate-spin text-ledger-forest" />
                  ) : (
                    <Camera size={15} className="text-ledger-forest" />
                  )}
                  Camera
                </Button>
                <Button
                  variant="secondary"
                  size="small"
                  disabled={anyUploading}
                  onClick={() => void handleNativePhoto("gallery")}
                >
                  <ImagePlus size={15} className="text-ledger-forest" />
                  Gallery
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98] hover:border-ledger-forest/60 hover:text-ledger-ink">
                  <Camera size={16} className="text-ledger-forest" />
                  Camera
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    capture="environment"
                    onChange={handleFileInputAdd}
                    className="sr-only"
                  />
                </label>
                <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-3 text-xs font-semibold text-ledger-secondary transition active:scale-[0.98] hover:border-ledger-forest/60 hover:text-ledger-ink">
                  <ImagePlus size={16} className="text-ledger-forest" />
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
        </div>
      </Card>

      {createError ? (
        <p
          role="alert"
          className="rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2.5 text-xs font-medium text-ledger-crimson"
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
            <LoaderCircle size={17} className="animate-spin" /> Publishing...
          </>
        ) : anyUploading ? (
          <>
            <LoaderCircle size={17} className="animate-spin" /> Uploading photos...
          </>
        ) : (
          "Publish Waste Post"
        )}
      </Button>
    </form>
  );
}
