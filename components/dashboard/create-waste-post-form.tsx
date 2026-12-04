"use client";

import {
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  LocateFixed,
  Mic,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { prepareVoiceUploadBlob } from "@/lib/audio";
import {
  PICKUP_WINDOWS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import {
  formatNumber,
  getCategoryMeta,
  getPickupWindowOptions,
} from "@/lib/i18n";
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

type PostModeTab = "photo" | "voice" | "manual";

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

interface AiBannerState {
  source: "photo" | "voice";
  rangeText?: string;
  condition?: "CLEAN_SORTED" | "MIXED" | "NEEDS_SORTING";
  confidence?: "HIGH" | "MEDIUM" | "LOW";
}

interface PhotoNoticeState {
  kind: "warning" | "error";
  text: string;
  rejectedSlotId?: string;
  retryUrl?: string;
  retrySlotId?: string;
  retryPair?: { file: File; thumb: File };
}

interface VoiceNoticeState {
  kind: "warning" | "error";
  text: string;
}

export function CreateWastePostForm({
  rates: initialRates,
  onCreated,
}: CreateWastePostFormProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const pf = t.household.postFlow;

  const [activeTab, setActiveTab] = useState<PostModeTab>("photo");
  const [rates, setRates] = useState<MarketRateItem[]>(initialRates ?? []);

  // Shared post form state (persists across tab switches)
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
  const photoSlotsRef = useRef<PhotoSlot[]>([]);
  photoSlotsRef.current = photoSlots;

  // Submission & GPS state
  const [createBusy, setCreateBusy] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [createError, setCreateError] = useState("");

  // AI & Photo AI state
  const [aiBanner, setAiBanner] = useState<AiBannerState | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<PhotoNoticeState | null>(null);

  // Voice AI state
  const [voiceState, setVoiceState] = useState<
    "idle" | "recording" | "processing"
  >("idle");
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<VoiceNoticeState | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceAutoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    return () => {
      for (const slot of photoSlotsRef.current) {
        URL.revokeObjectURL(slot.previewUrl);
      }
    };
  }, []);

  const cleanupVoiceResources = useCallback(() => {
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceAutoStopRef.current) {
      clearTimeout(voiceAutoStopRef.current);
      voiceAutoStopRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      cleanupVoiceResources();
    };
  }, [cleanupVoiceResources]);

  const switchTab = (tab: PostModeTab) => {
    if (tab === activeTab) return;
    void triggerHaptic("light");
    setActiveTab(tab);
  };

  // --- Photo Upload & Analysis ---

  const analyzePhotoUrl = useCallback(
    async (imageUrl: string, slotId?: string) => {
      if (!imageUrl || aiBusy) return;

      setAiBusy(true);
      setPhotoNotice(null);
      try {
        const { response, result } = await apiFetch<{
          isRecyclable: boolean;
          rejectionReason: string | null;
          category: WasteCategory;
          title: string;
          description: string;
          estimatedWeightKg: number;
          condition: "CLEAN_SORTED" | "MIXED" | "NEEDS_SORTING";
          confidence: "HIGH" | "MEDIUM" | "LOW";
          estimatedPayoutRange: { minBdt: number; maxBdt: number };
        }>("/api/ai/analyze-waste", {
          method: "POST",
          body: JSON.stringify({
            imageUrl,
            lang,
          }),
        });

        if (!response.ok || !result.success || !result.data) {
          setPhotoNotice({
            kind: "error",
            text: result.error?.message ?? pf.photoErrorFallback,
            retryUrl: imageUrl,
            retrySlotId: slotId,
          });
          void triggerHaptic("error");
          return;
        }

        const data = result.data;
        if (!data.isRecyclable) {
          setPhotoNotice({
            kind: "warning",
            text: data.rejectionReason || pf.photoNotRecyclableFallback,
            rejectedSlotId: slotId,
          });
          void triggerHaptic("warning");
          return;
        }

        setCategory(data.category);
        setTitle(data.title);
        setDescription(data.description);
        setEstimatedWeightKg(String(data.estimatedWeightKg));
        setAiBanner({
          source: "photo",
          condition: data.condition,
          confidence: data.confidence,
          rangeText: `৳${formatNumber(data.estimatedPayoutRange.minBdt, lang)}–${formatNumber(data.estimatedPayoutRange.maxBdt, lang)}`,
        });
        void triggerHaptic("success");
        setActiveTab("manual");
      } catch {
        setPhotoNotice({
          kind: "error",
          text: pf.photoErrorFallback,
          retryUrl: imageUrl,
          retrySlotId: slotId,
        });
        void triggerHaptic("error");
      } finally {
        setAiBusy(false);
      }
    },
    [aiBusy, lang, pf],
  );

  const uploadCompressedPair = useCallback(
    async (pair: { file: File; thumb: File }, autoAnalyze: boolean) => {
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

        if (!response.ok || !result.success || !result.data?.url) {
          throw new Error(result.error?.message ?? pf.photoErrorFallback);
        }

        const uploadedUrl = result.data.url;
        setPhotoSlots((prev) =>
          prev.map((slot) =>
            slot.id === slotId
              ? {
                  ...slot,
                  uploadedUrl,
                  uploading: false,
                  progress: 100,
                }
              : slot,
          ),
        );
        void triggerHaptic("light");

        if (autoAnalyze) {
          await analyzePhotoUrl(uploadedUrl, slotId);
        }
      } catch (err) {
        URL.revokeObjectURL(localPreview);
        setPhotoSlots((prev) => prev.filter((slot) => slot.id !== slotId));
        const message =
          err instanceof Error ? err.message : pf.photoErrorFallback;
        if (autoAnalyze) {
          setPhotoNotice({ kind: "error", text: message, retryPair: pair });
        } else {
          setCreateError(message);
        }
        void triggerHaptic("error");
      }
    },
    [analyzePhotoUrl, pf.photoErrorFallback],
  );

  const handleNativePhoto = async (
    mode: "camera" | "gallery",
    autoAnalyze: boolean,
  ) => {
    if (photoSlots.length >= 3) return;
    setCreateError("");
    if (autoAnalyze) setPhotoNotice(null);
    try {
      const pair = await captureCompressedPhotoFiles(mode, 1080, 0.78);
      if (pair) {
        await uploadCompressedPair(pair, autoAnalyze);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : pf.photoErrorFallback;
      if (autoAnalyze) {
        setPhotoNotice({ kind: "error", text: message });
      } else {
        setCreateError(message);
      }
    }
  };

  const handleFileInputAdd = async (
    e: ChangeEvent<HTMLInputElement>,
    autoAnalyze: boolean,
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setCreateError("");
    if (autoAnalyze) setPhotoNotice(null);

    const remaining = 3 - photoSlots.length;
    if (remaining <= 0) return;

    try {
      const selected = autoAnalyze ? files.slice(0, 1) : files.slice(0, remaining);
      const pairs = await Promise.all(
        selected.map((f) => compressImageFileToBlob(f, 1080, 0.78)),
      );
      await Promise.all(
        pairs.map((pair) => uploadCompressedPair(pair, autoAnalyze)),
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : pf.photoErrorFallback;
      if (autoAnalyze) {
        setPhotoNotice({ kind: "error", text: message });
      } else {
        setCreateError(message);
      }
    }
  };

  const removeSlot = (slotId: string) => {
    setPhotoSlots((prev) => {
      const target = prev.find((s) => s.id === slotId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((s) => s.id !== slotId);
    });
    if (photoNotice?.rejectedSlotId === slotId) {
      setPhotoNotice(null);
    }
  };

  const handlePhotoRetry = () => {
    if (!photoNotice || anyUploading || aiBusy) return;
    const { rejectedSlotId, retryUrl, retrySlotId, retryPair } = photoNotice;
    setPhotoNotice(null);
    if (rejectedSlotId) {
      removeSlot(rejectedSlotId);
      return;
    }
    if (retryPair) {
      void uploadCompressedPair(retryPair, true);
      return;
    }
    if (retryUrl) {
      void analyzePhotoUrl(retryUrl, retrySlotId);
    }
  };

  // --- Voice Recording & Analysis ---

  const submitVoiceAudio = useCallback(
    async (blob: Blob, mimeType: string) => {
      if (blob.size <= 0) {
        setVoiceState("idle");
        setVoiceNotice({
          kind: "warning",
          text: pf.voiceNoAudio,
        });
        return;
      }

      setVoiceState("processing");
      setVoiceNotice(null);

      try {
        const prepared = await prepareVoiceUploadBlob(blob, mimeType);
        const file = new File([prepared.blob], `voice-note.${prepared.ext}`, {
          type: prepared.mimeType,
        });
        const formData = new FormData();
        formData.append("audio", file);
        formData.append("lang", lang);

        const { response, result } = await apiFetch<{
          spokenLanguage?: "bn" | "en";
          transcript: string;
          isRelevant: boolean;
          rejectionReason: string | null;
          category: WasteCategory;
          title: string;
          description: string;
          estimatedWeightKg: number | null;
          pickupWindow: string | null;
          areaHint: string | null;
          estimatedPayoutRange: { minBdt: number; maxBdt: number } | null;
        }>("/api/ai/voice-to-post", {
          method: "POST",
          body: formData,
        });

        if (!response.ok || !result.success || !result.data) {
          setVoiceNotice({
            kind: "error",
            text: result.error?.message ?? pf.voiceErrorFallback,
          });
          void triggerHaptic("error");
          return;
        }

        const data = result.data;
        if (data.transcript) {
          setVoiceTranscript(data.transcript);
        }

        if (!data.isRelevant) {
          setVoiceNotice({
            kind: "warning",
            text: data.rejectionReason || pf.voiceNotRelevantFallback,
          });
          void triggerHaptic("warning");
          return;
        }

        setCategory(data.category);
        if (data.title) setTitle(data.title);
        if (data.description) setDescription(data.description);
        if (data.estimatedWeightKg !== null) {
          setEstimatedWeightKg(String(data.estimatedWeightKg));
        }
        if (data.pickupWindow !== null) {
          setPickupWindow(data.pickupWindow);
        }
        if (data.areaHint !== null && data.areaHint.trim().length >= 3) {
          setArea(data.areaHint.trim());
        }

        setAiBanner({
          source: "voice",
          rangeText: data.estimatedPayoutRange
            ? `৳${formatNumber(data.estimatedPayoutRange.minBdt, lang)}–${formatNumber(data.estimatedPayoutRange.maxBdt, lang)}`
            : undefined,
        });
        void triggerHaptic("success");
        setActiveTab("manual");
      } catch {
        setVoiceNotice({
          kind: "error",
          text: pf.voiceErrorFallback,
        });
        void triggerHaptic("error");
      } finally {
        setVoiceState("idle");
      }
    },
    [lang, pf],
  );

  const stopVoiceRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      try {
        recorder.stop();
      } catch {
        cleanupVoiceResources();
        setVoiceState("idle");
      }
    } else {
      cleanupVoiceResources();
      setVoiceState("idle");
    }
  }, [cleanupVoiceResources]);

  const startVoiceRecording = async () => {
    if (voiceState !== "idle") return;
    setVoiceNotice(null);

    if (
      typeof window === "undefined" ||
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setVoiceNotice({
        kind: "warning",
        text: pf.voiceUnsupported,
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus",
      )
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      const activeMime = recorder.mimeType || preferredMime || "audio/webm";

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        cleanupVoiceResources();
        const blob = new Blob(chunks, { type: activeMime });
        void submitVoiceAudio(blob, activeMime);
      };

      recorder.onerror = () => {
        cleanupVoiceResources();
        setVoiceState("idle");
        setVoiceNotice({
          kind: "error",
          text: pf.voiceRecordFailed,
        });
      };

      setVoiceSeconds(0);
      setVoiceState("recording");
      void triggerHaptic("light");
      recorder.start();

      voiceTimerRef.current = setInterval(() => {
        setVoiceSeconds((prev) => Math.min(30, prev + 1));
      }, 1000);

      voiceAutoStopRef.current = setTimeout(() => {
        stopVoiceRecording();
      }, 30_000);
    } catch (err) {
      cleanupVoiceResources();
      setVoiceState("idle");
      const errorName = err instanceof DOMException ? err.name : "";
      const isNoDevice =
        errorName === "NotFoundError" || errorName === "DevicesNotFoundError";
      const isPermissionDenied =
        errorName === "NotAllowedError" ||
        errorName === "PermissionDeniedError" ||
        errorName === "SecurityError";

      setVoiceNotice({
        kind: "warning",
        text: isNoDevice
          ? pf.voiceNoMic
          : isPermissionDenied
            ? pf.voicePermissionDenied
            : pf.voiceRecordFailed,
      });
    }
  };

  // --- Shared Form Actions ---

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
      setCreateError(err instanceof Error ? err.message : pf.gpsError);
    } finally {
      setGpsBusy(false);
    }
  };

  const anyUploading = photoSlots.some((s) => s.uploading);
  const uploadedUrls = photoSlots
    .map((s) => s.uploadedUrl)
    .filter((u): u is string => Boolean(u));

  const selectedCategoryRate = rates.find((r) => r.category === category);
  const selectedMeta = WASTE_CATEGORY_META[category];
  const selectedLocMeta = getCategoryMeta(category, lang);
  const pickupOptions = getPickupWindowOptions(lang);
  const minRate = selectedCategoryRate?.minPriceBdt ?? selectedMeta.defaultMin;
  const maxRate = selectedCategoryRate?.maxPriceBdt ?? selectedMeta.defaultMax;
  const parsedWeight = Number(estimatedWeightKg);
  const validWeight =
    Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 0;
  const estMinTotal = Math.round(validWeight * minRate);
  const estMaxTotal = Math.round(validWeight * maxRate);
  const nativeMode = isNativePlatform();

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (anyUploading) {
      setCreateError(pf.waitUploads);
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const effectiveTitle =
      trimmedTitle.length === 0
        ? lang === "bn"
          ? `${selectedLocMeta.short} (${validWeight > 0 ? `${validWeight} ${t.common.kg}` : selectedLocMeta.label})`
          : `${selectedLocMeta.label} (${validWeight > 0 ? `${validWeight} kg` : "Recyclables"})`
        : trimmedTitle;
    const effectiveDescription =
      trimmedDesc.length === 0
        ? lang === "bn"
          ? `${selectedLocMeta.label} বিক্রয়ের জন্য প্রস্তুত (${selectedLocMeta.examples})।`
          : `${selectedLocMeta.label} ready for pickup (${selectedLocMeta.examples}).`
        : trimmedDesc;

    setCreateBusy(true);
    setCreateError("");
    try {
      const { response, result } = await apiFetch<{ post: WastePostItem }>(
        "/api/posts",
        {
          method: "POST",
          body: JSON.stringify({
            category,
            title: effectiveTitle,
            description: effectiveDescription,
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
        setCreateError(result.error?.message ?? pf.checkFieldsError);
        void triggerHaptic("error");
        return;
      }
      void triggerHaptic("success");
      showToast({
        title: pf.listingPublishedTitle,
        description: pf.listingPublishedDesc,
      });
      if (onCreated) {
        onCreated(result.data.post);
      } else {
        router.push(`/dashboard/household/posts/${result.data.post.id}`);
      }
    } catch {
      setCreateError(t.common.networkError);
      void triggerHaptic("error");
    } finally {
      setCreateBusy(false);
    }
  };

  const formattedVoiceTimer = `00:${String(voiceSeconds).padStart(2, "0")} / 00:30`;
  const latestPhotoSlot = photoSlots[photoSlots.length - 1] ?? null;
  const firstUploadedUrl = uploadedUrls[0] ?? null;

  const conditionLabel =
    aiBanner?.condition === "CLEAN_SORTED"
      ? pf.conditionClean
      : aiBanner?.condition === "MIXED"
        ? pf.conditionMixed
        : aiBanner?.condition === "NEEDS_SORTING"
          ? pf.conditionNeedsSorting
          : null;

  const confidenceLabel =
    aiBanner?.confidence === "HIGH"
      ? pf.confidenceHigh
      : aiBanner?.confidence === "MEDIUM"
        ? pf.confidenceMedium
        : aiBanner?.confidence === "LOW"
          ? pf.confidenceLow
          : null;

  return (
    <div className="space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
      {/* 3-Tab Top Segmented Control */}
      <div
        role="tablist"
        aria-label={t.household.createPostTitle}
        className="grid grid-cols-3 gap-1 rounded-2xl border border-ledger-border bg-ledger-recessed p-1"
      >
        {(
          [
            { id: "photo", label: pf.tabPhoto },
            { id: "voice", label: pf.tabVoice },
            { id: "manual", label: pf.tabManual },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(tab.id)}
              className={`flex min-h-[44px] items-center justify-center rounded-xl px-1.5 py-1 text-center text-[11px] font-bold leading-tight transition sm:text-xs ${
                active
                  ? "bg-ledger-forest text-ledger-forestInk shadow-sm"
                  : "text-ledger-secondary hover:text-ledger-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PHOTO AI */}
      {activeTab === "photo" ? (
        <section
          role="tabpanel"
          className="space-y-3 rounded-2xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger"
        >
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-ledger-ink">
              {pf.photoTitle}
            </h2>
            <p className="text-xs text-ledger-secondary">{pf.photoSubtitle}</p>
          </div>

          {/* Latest / Active Photo Preview with Analyzing State */}
          {latestPhotoSlot ? (
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-2xl border border-ledger-border bg-ledger-recessed">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={latestPhotoSlot.previewUrl}
                  alt="Recyclables preview"
                  className={`h-52 w-full object-cover transition ${
                    latestPhotoSlot.uploading || aiBusy ? "opacity-55" : ""
                  }`}
                />

                {latestPhotoSlot.uploading || aiBusy ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ledger-canvas/70 px-4 text-center backdrop-blur-[2px]">
                    <LoaderCircle
                      size={28}
                      className="animate-spin text-ledger-accentInk"
                    />
                    <span className="rounded-full border border-ledger-border bg-ledger-surface px-3 py-1 text-xs font-bold text-ledger-ink shadow-sm">
                      {latestPhotoSlot.uploading
                        ? pf.uploadingPhoto
                        : pf.analyzingPhoto}
                    </span>
                  </div>
                ) : null}

                {!latestPhotoSlot.uploading && !aiBusy ? (
                  <button
                    type="button"
                    aria-label={t.common.delete}
                    onClick={() => removeSlot(latestPhotoSlot.id)}
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-ledger-border bg-ledger-surface/95 text-ledger-ink shadow"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>

              {photoSlots.length > 1 ? (
                <div className="grid grid-cols-3 gap-2">
                  {photoSlots.map((slot, idx) => (
                    <div
                      key={slot.id}
                      className="relative overflow-hidden rounded-xl border border-ledger-border bg-ledger-recessed"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slot.previewUrl}
                        alt={`Attached photo ${idx + 1}`}
                        className="h-14 w-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label={t.common.delete}
                        onClick={() => removeSlot(slot.id)}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md border border-ledger-border bg-ledger-surface/95 text-ledger-ink shadow"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Rejection / Error Feedback with Retry & Switch to Manual */}
          {photoNotice ? (
            <div
              role="alert"
              className={`space-y-2.5 rounded-2xl border p-3 ${
                photoNotice.kind === "warning"
                  ? "border-ledger-ochre/40 bg-ledger-ochre/10 text-ledger-ink"
                  : "border-ledger-crimson/35 bg-ledger-crimson/10 text-ledger-crimson"
              }`}
            >
              <p className="text-xs font-semibold leading-relaxed">
                {photoNotice.text}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={anyUploading || aiBusy}
                  onClick={handlePhotoRetry}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-2 text-center text-xs font-bold leading-tight text-ledger-ink transition active:scale-95 disabled:opacity-50"
                >
                  <RotateCcw size={14} className="shrink-0" />
                  {pf.retry}
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("manual")}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-ledger-forest px-2 text-center text-xs font-bold leading-tight text-ledger-forestInk transition active:scale-95"
                >
                  {pf.switchToManual}
                </button>
              </div>
            </div>
          ) : null}

          {/* Re-analyze existing attached photo if user returned to Photo tab */}
          {firstUploadedUrl && !aiBusy && !anyUploading && !photoNotice ? (
            <button
              type="button"
              onClick={() =>
                void analyzePhotoUrl(firstUploadedUrl, photoSlots[0]?.id)
              }
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-ledger-forest px-4 text-xs font-bold text-ledger-forestInk shadow-sm transition hover:bg-ledger-forestHover active:scale-[0.99]"
            >
              <ScanLine size={15} />
              <span>{pf.reanalyzePhoto}</span>
            </button>
          ) : null}

          {/* Large, Tap-Friendly Camera / Gallery Capture Area */}
          {photoSlots.length < 3 ? (
            nativeMode ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={anyUploading || aiBusy}
                  onClick={() => void handleNativePhoto("camera", true)}
                  className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ledger-forest/45 bg-ledger-recessed/80 px-2.5 py-3 text-center text-ledger-ink transition hover:border-ledger-forest hover:bg-ledger-recessed active:scale-[0.98] disabled:opacity-50"
                >
                  <Camera size={22} className="text-ledger-accentInk" />
                  <span className="text-xs font-bold leading-tight">{pf.cameraAction}</span>
                </button>
                <button
                  type="button"
                  disabled={anyUploading || aiBusy}
                  onClick={() => void handleNativePhoto("gallery", true)}
                  className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-ledger-border bg-ledger-recessed px-2.5 py-3 text-center text-ledger-ink transition hover:border-ledger-forest/60 active:scale-[0.98] disabled:opacity-50"
                >
                  <ImagePlus size={22} className="text-ledger-accentInk" />
                  <span className="text-xs font-bold leading-tight">{pf.galleryAction}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <label
                  className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ledger-forest/45 bg-ledger-recessed/80 px-2.5 py-3 text-center text-ledger-ink transition hover:border-ledger-forest hover:bg-ledger-recessed active:scale-[0.98] ${
                    anyUploading || aiBusy
                      ? "pointer-events-none opacity-50"
                      : ""
                  }`}
                >
                  <Camera size={22} className="text-ledger-accentInk" />
                  <span className="text-xs font-bold leading-tight">{pf.cameraAction}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    capture="environment"
                    disabled={anyUploading || aiBusy}
                    onChange={(e) => void handleFileInputAdd(e, true)}
                    className="sr-only"
                  />
                </label>
                <label
                  className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-ledger-border bg-ledger-recessed px-2.5 py-3 text-center text-ledger-ink transition hover:border-ledger-forest/60 active:scale-[0.98] ${
                    anyUploading || aiBusy
                      ? "pointer-events-none opacity-50"
                      : ""
                  }`}
                >
                  <ImagePlus size={22} className="text-ledger-accentInk" />
                  <span className="text-xs font-bold leading-tight">{pf.galleryAction}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    disabled={anyUploading || aiBusy}
                    onChange={(e) => void handleFileInputAdd(e, true)}
                    className="sr-only"
                  />
                </label>
              </div>
            )
          ) : (
            <p className="rounded-xl border border-ledger-border bg-ledger-recessed px-3 py-2 text-center text-xs font-medium text-ledger-secondary">
              {pf.photoLimitReached}
            </p>
          )}

          <p className="text-center text-[11px] text-ledger-muted">
            {pf.photoReadyHint}
          </p>
        </section>
      ) : null}

      {/* TAB 2: VOICE */}
      {activeTab === "voice" ? (
        <section
          role="tabpanel"
          className="space-y-4 rounded-2xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger"
        >
          <div className="space-y-1 text-center">
            <h2 className="text-sm font-bold text-ledger-ink">
              {pf.voiceTitle}
            </h2>
            <p className="text-xs text-ledger-secondary">{pf.voiceSubtitle}</p>
          </div>

          <div className="flex flex-col items-center justify-center py-3">
            {voiceState === "recording" ? (
              <div className="flex flex-col items-center gap-3">
                <div className="relative flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute h-28 w-28 animate-ping rounded-full bg-ledger-crimson/20"
                  />
                  <button
                    type="button"
                    onClick={stopVoiceRecording}
                    aria-label={pf.stopAndFill}
                    className="relative flex h-24 w-24 items-center justify-center rounded-full bg-ledger-crimson text-white shadow-elevated transition active:scale-95"
                  >
                    <Square size={28} className="fill-current" />
                  </button>
                </div>

                <div className="space-y-1 text-center">
                  <p className="text-xs font-semibold text-ledger-ink">
                    {pf.recordingNow}
                  </p>
                  <p className="font-mono text-sm font-bold tabular-nums text-ledger-crimson">
                    {formattedVoiceTimer}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-ledger-forest px-5 text-xs font-bold text-ledger-forestInk shadow-sm transition hover:bg-ledger-forestHover active:scale-95"
                >
                  <Square size={12} className="fill-current" />
                  <span>{pf.stopAndFill}</span>
                </button>
              </div>
            ) : voiceState === "processing" ? (
              <div className="flex flex-col items-center gap-3 py-2">
                <div className="flex h-24 w-24 items-center justify-center rounded-full border border-ledger-border bg-ledger-recessed">
                  <LoaderCircle
                    size={32}
                    className="animate-spin text-ledger-accentInk"
                  />
                </div>
                <p className="text-xs font-bold text-ledger-ink">
                  {pf.processingVoice}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  aria-label={pf.tapToRecord}
                  className="flex h-24 w-24 items-center justify-center rounded-full bg-ledger-forest text-ledger-forestInk shadow-glow transition hover:bg-ledger-forestHover active:scale-95"
                >
                  <Mic size={34} />
                </button>
                <p className="text-xs font-semibold text-ledger-ink">
                  {pf.tapToRecord}
                </p>
              </div>
            )}
          </div>

          {voiceTranscript && voiceNotice ? (
            <div className="rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 py-2 text-xs text-ledger-secondary">
              <span className="font-semibold text-ledger-ink">
                {pf.heardLabel}{" "}
              </span>
              {voiceTranscript}
            </div>
          ) : null}

          {voiceNotice ? (
            <div
              role="alert"
              className={`space-y-2.5 rounded-2xl border p-3 ${
                voiceNotice.kind === "warning"
                  ? "border-ledger-ochre/40 bg-ledger-ochre/10 text-ledger-ink"
                  : "border-ledger-crimson/35 bg-ledger-crimson/10 text-ledger-crimson"
              }`}
            >
              <p className="text-xs font-semibold leading-relaxed">
                {voiceNotice.text}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVoiceNotice(null);
                    void startVoiceRecording();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-surface px-2 text-center text-xs font-bold leading-tight text-ledger-ink transition active:scale-95"
                >
                  <RotateCcw size={14} className="shrink-0" />
                  {pf.retry}
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("manual")}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-ledger-forest px-2 text-center text-xs font-bold leading-tight text-ledger-forestInk transition active:scale-95"
                >
                  {pf.switchToManual}
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-ledger-border bg-ledger-recessed/70 px-3.5 py-2.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ledger-muted">
              {pf.exampleLabel}
            </p>
            <p className="mt-0.5 text-xs font-medium text-ledger-ink">
              {pf.examplePrompt}
            </p>
          </div>
        </section>
      ) : null}

      {/* TAB 3: MANUAL (Review & Post) */}
      {activeTab === "manual" ? (
        <form onSubmit={handleCreatePost} className="space-y-3">
          {/* AI Auto-fill Review Banner */}
          {aiBanner ? (
            <div
              role="status"
              className="rounded-2xl border border-ledger-forest/35 bg-ledger-forest/10 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <Sparkles
                    size={16}
                    className="mt-0.5 shrink-0 text-ledger-accentInk"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-bold text-ledger-ink">
                      {aiBanner.source === "photo"
                        ? pf.aiFilledFromPhoto
                        : pf.aiFilledFromVoice}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {aiBanner.rangeText ? (
                        <span className="rounded-full bg-ledger-surface px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-ledger-accentInk">
                          {aiBanner.rangeText}
                        </span>
                      ) : null}
                      {conditionLabel ? (
                        <span className="rounded-full border border-ledger-border bg-ledger-surface px-2 py-0.5 text-[11px] font-medium text-ledger-secondary">
                          {conditionLabel}
                        </span>
                      ) : null}
                      {confidenceLabel ? (
                        <span className="rounded-full border border-ledger-border bg-ledger-surface px-2 py-0.5 text-[11px] font-medium text-ledger-secondary">
                          {confidenceLabel}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t.common.close}
                  onClick={() => setAiBanner(null)}
                  className="shrink-0 rounded-lg p-1 text-ledger-muted hover:text-ledger-ink"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : null}

          {/* Dismissible Voice Transcript Chip */}
          {voiceTranscript ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-ledger-border bg-ledger-surface px-3 py-2 text-xs text-ledger-secondary shadow-ledger">
              <p className="min-w-0 break-words">
                <span className="font-semibold text-ledger-ink">
                  {pf.heardLabel}{" "}
                </span>
                {voiceTranscript}
              </p>
              <button
                type="button"
                aria-label={pf.dismissTranscript}
                onClick={() => setVoiceTranscript(null)}
                className="shrink-0 rounded p-1 text-ledger-muted hover:text-ledger-ink"
              >
                <X size={13} />
              </button>
            </div>
          ) : null}

          {/* Category Selector Card */}
          <section className="rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ledger-secondary">
                {t.household.selectCategory}
              </span>
              <span className="rounded-full bg-ledger-forest/10 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ledger-accentInk">
                ৳{formatNumber(minRate, lang)}–{formatNumber(maxRate, lang)}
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
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                      selected
                        ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk shadow-sm"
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
                        selected
                          ? "text-ledger-forestInk/85"
                          : "text-ledger-muted"
                      }`}
                    >
                      ৳{formatNumber(cMin, lang)}–{formatNumber(cMax, lang)}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-[11px] text-ledger-muted">
              {selectedLocMeta.examples}
            </p>
          </section>

          {/* Item Details & Weight Card */}
          <section className="space-y-2.5 rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="post-title"
                  className="text-xs font-semibold text-ledger-secondary"
                >
                  {t.household.titleLabel}
                </label>
                <span className="text-[10px] text-ledger-muted">
                  {pf.autoFallbackHint}
                </span>
              </div>
              <input
                id="post-title"
                name="title"
                placeholder={t.household.titlePlaceholder}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 w-full rounded-xl border border-ledger-border bg-ledger-recessed/70 px-3 text-sm text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="post-description"
                  className="text-xs font-semibold text-ledger-secondary"
                >
                  {t.household.descriptionLabel}
                </label>
                <span className="text-[10px] text-ledger-muted">
                  {pf.autoFallbackHint}
                </span>
              </div>
              <textarea
                id="post-description"
                name="description"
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
                    {pf.estPrefix} ৳{formatNumber(estMinTotal, lang)}–
                    {formatNumber(estMaxTotal, lang)}
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustWeight(-1)}
                  aria-label="Decrease weight by 1 kg"
                  className="inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95"
                >
                  <Minus size={13} /> 1
                </button>
                <div className="relative flex min-w-0 items-center">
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
                    className="h-11 w-full min-w-0 rounded-xl border border-ledger-border bg-ledger-recessed/70 pl-3 pr-10 font-mono text-sm font-bold tabular-nums text-ledger-ink outline-none transition focus:border-ledger-forest focus:bg-ledger-surface focus:ring-2 focus:ring-ledger-ringFocus"
                  />
                  <span className="pointer-events-none absolute right-2.5 text-xs font-medium text-ledger-muted">
                    {t.common.kg}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => adjustWeight(1)}
                  aria-label="Increase weight by 1 kg"
                  className="inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95"
                >
                  <Plus size={13} /> 1
                </button>
                <button
                  type="button"
                  onClick={() => adjustWeight(5)}
                  aria-label="Increase weight by 5 kg"
                  className="inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-canvas active:scale-95"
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
                      className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-[transform,border-color,background-color] duration-150 active:scale-95 ${
                        selected
                          ? "border-ledger-forest bg-ledger-forest text-ledger-forestInk"
                          : "border-ledger-border bg-ledger-recessed text-ledger-ink hover:bg-ledger-canvas"
                      }`}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="text-xs font-bold leading-tight">
                          {opt.title}
                        </span>
                        <span
                          className={`mt-0.5 text-[11px] font-medium leading-tight ${
                            selected
                              ? "text-ledger-forestInk/85"
                              : "text-ledger-secondary"
                          }`}
                        >
                          {opt.time}
                        </span>
                      </span>
                      {selected ? (
                        <Check size={14} className="shrink-0" />
                      ) : (
                        <span className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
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
                  placeholder={t.auth.areaPlaceholder}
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
                    <LoaderCircle
                      size={14}
                      className="animate-spin text-ledger-accentInk"
                    />
                  ) : (
                    <LocateFixed size={14} />
                  )}
                  <span>{coords ? "GPS ✓" : "GPS"}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Photos Card (pre-attached from Photo AI or added here, up to 3) */}
          <section className="rounded-2xl border border-ledger-border bg-ledger-surface p-3 shadow-ledger">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-ledger-secondary">
                {pf.photosTitle} ({photoSlots.length}/3)
              </span>
              <span className="text-[11px] text-ledger-muted">
                {t.common.optional}
              </span>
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
                            className="h-full bg-ledger-canvas transition-all"
                            style={{ width: `${slot.progress}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      aria-label={t.common.delete}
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
                    onClick={() => void handleNativePhoto("camera", false)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-center text-xs font-semibold leading-tight text-ledger-ink transition hover:bg-ledger-canvas active:scale-95 disabled:opacity-50"
                  >
                    {anyUploading ? (
                      <LoaderCircle
                        size={14}
                        className="animate-spin text-ledger-accentInk"
                      />
                    ) : (
                      <Camera size={14} className="shrink-0 text-ledger-accentInk" />
                    )}
                    {pf.cameraBtn}
                  </button>
                  <button
                    type="button"
                    disabled={anyUploading}
                    onClick={() => void handleNativePhoto("gallery", false)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-recessed px-2.5 text-center text-xs font-semibold leading-tight text-ledger-ink transition hover:bg-ledger-canvas active:scale-95 disabled:opacity-50"
                  >
                    <ImagePlus size={14} className="shrink-0 text-ledger-accentInk" />
                    {pf.galleryBtn}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-2.5 text-center text-xs font-semibold leading-tight text-ledger-secondary transition hover:border-ledger-forest/60 hover:text-ledger-ink active:scale-[0.98]">
                    <Camera size={14} className="shrink-0 text-ledger-accentInk" />
                    {pf.cameraBtn}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      capture="environment"
                      onChange={(e) => void handleFileInputAdd(e, false)}
                      className="sr-only"
                    />
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-ledger-border bg-ledger-recessed px-2.5 text-center text-xs font-semibold leading-tight text-ledger-secondary transition hover:border-ledger-forest/60 hover:text-ledger-ink active:scale-[0.98]">
                    <ImagePlus size={14} className="shrink-0 text-ledger-accentInk" />
                    {pf.galleryBtn}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      multiple
                      onChange={(e) => void handleFileInputAdd(e, false)}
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
              `${t.household.publishPost} · ~৳${formatNumber(estMinTotal, lang)}–${formatNumber(estMaxTotal, lang)}`
            ) : (
              t.household.publishPost
            )}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
