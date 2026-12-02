"use client";

import {
  Camera,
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
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import { apiFetch } from "@/lib/api-client";
import {
  PICKUP_WINDOWS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import {
  captureCompressedPhoto,
  compressImageFile,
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

export function CreateWastePostForm({
  rates: initialRates,
  onCreated,
}: CreateWastePostFormProps) {
  const { user } = useAuth();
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
  const [photos, setPhotos] = useState<string[]>([]);
  const [createBusy, setCreateBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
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
    const next = Math.max(0.5, Math.min(5000, Math.round((base + delta) * 10) / 10));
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

  const handleNativePhoto = async (mode: "camera" | "gallery") => {
    if (photos.length >= 3) return;
    setPhotoBusy(true);
    setCreateError("");
    try {
      const dataUrl = await captureCompressedPhoto(mode, 960, 0.72);
      if (dataUrl) {
        setPhotos((prev) => [...prev, dataUrl].slice(0, 3));
        void triggerHaptic("light");
      }
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to capture photo.",
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleFileInputAdd = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setCreateError("");
    setPhotoBusy(true);
    try {
      const remaining = 3 - photos.length;
      const compressed = await Promise.all(
        files.slice(0, remaining).map((f) => compressImageFile(f, 960, 0.72)),
      );
      setPhotos((prev) => [...prev, ...compressed].slice(0, 3));
      void triggerHaptic("light");
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Invalid photo.");
    } finally {
      setPhotoBusy(false);
    }
    e.target.value = "";
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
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
            photos,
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
    <form onSubmit={handleCreatePost} className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-medium text-[#A1A1AA]">
          Waste category
        </p>
        <div className="grid grid-cols-2 gap-2">
          {WASTE_CATEGORIES.map((cat) => {
            const selected = category === cat;
            const rate = rates.find((r) => r.category === cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  void triggerHaptic("light");
                }}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                  selected
                    ? "border-[#10B981] bg-[#10B981]/10"
                    : "border-[#27272A] bg-[#121215]"
                }`}
              >
                <span
                  className={`text-xs font-semibold ${
                    selected ? "text-[#10B981]" : "text-[#FAFAFA]"
                  }`}
                >
                  {WASTE_CATEGORY_META[cat].shortLabel}
                </span>
                <span className="mt-0.5 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                  ৳{rate?.minPriceBdt ?? WASTE_CATEGORY_META[cat].defaultMin}–
                  {rate?.maxPriceBdt ?? WASTE_CATEGORY_META[cat].defaultMax}/kg
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-[#A1A1AA]">
          Examples: {WASTE_CATEGORY_META[category].examples}
          {selectedCategoryRate
            ? ` · Ref: ৳${selectedCategoryRate.minPriceBdt}–${selectedCategoryRate.maxPriceBdt}/kg`
            : ""}
        </p>
      </div>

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

      <div className="space-y-2">
        <Field
          label="Estimated weight (kg)"
          name="estimatedWeightKg"
          type="number"
          step="0.5"
          min="0.5"
          required
          inputMode="decimal"
          className="font-mono tabular-nums"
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

      <SelectField
        label="Pickup time window"
        name="pickupWindow"
        value={pickupWindow}
        onChange={(e) => setPickupWindow(e.target.value)}
      >
        {PICKUP_WINDOWS.map((win) => (
          <option key={win} value={win}>
            {win}
          </option>
        ))}
      </SelectField>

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
          <LoaderCircle size={15} className="animate-spin text-[#10B981]" />
        ) : (
          <LocateFixed size={15} className="text-[#10B981]" />
        )}
        {coords
          ? `GPS Attached (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
          : "Capture GPS Location"}
      </Button>

      <div>
        <p className="mb-2 text-xs font-medium text-[#A1A1AA]">
          Waste photos ({photos.length}/3)
        </p>
        {photos.length > 0 ? (
          <div className="mb-2 grid grid-cols-3 gap-2">
            {photos.map((src, idx) => (
              <div
                key={idx}
                className="relative overflow-hidden rounded-xl border border-[#27272A]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`Waste preview ${idx + 1}`}
                  className="h-24 w-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() =>
                    setPhotos((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg bg-[#09090B]/90 text-[#FAFAFA]"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {photos.length < 3 ? (
          nativeMode ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="small"
                disabled={photoBusy}
                onClick={() => void handleNativePhoto("camera")}
              >
                {photoBusy ? (
                  <LoaderCircle size={15} className="animate-spin text-[#10B981]" />
                ) : (
                  <Camera size={15} className="text-[#10B981]" />
                )}
                Camera
              </Button>
              <Button
                variant="secondary"
                size="small"
                disabled={photoBusy}
                onClick={() => void handleNativePhoto("gallery")}
              >
                <ImagePlus size={15} className="text-[#10B981]" />
                Gallery
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#27272A] bg-[#121215] px-3 text-xs font-medium text-[#A1A1AA] transition active:scale-[0.98] hover:border-[#10B981]/60 hover:text-[#FAFAFA]">
                <Camera size={16} className="text-[#10B981]" />
                Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileInputAdd}
                  className="sr-only"
                />
              </label>
              <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#27272A] bg-[#121215] px-3 text-xs font-medium text-[#A1A1AA] transition active:scale-[0.98] hover:border-[#10B981]/60 hover:text-[#FAFAFA]">
                <ImagePlus size={16} className="text-[#10B981]" />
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

      {createError ? (
        <p
          role="alert"
          className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs text-[#F43F5E]"
        >
          {createError}
        </p>
      ) : null}

      <Button type="submit" disabled={createBusy} className="w-full">
        {createBusy ? (
          <>
            <LoaderCircle size={17} className="animate-spin" /> Publishing...
          </>
        ) : (
          "Publish Waste Post"
        )}
      </Button>
    </form>
  );
}
