import { NextRequest } from "next/server";
import {
  AiParseError,
  AiUnavailableError,
  generateStructuredJsonFromText,
  isAiConfigured,
  transcribeAudioWithMistral,
} from "@/lib/ai";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
} from "@/lib/api-response";
import {
  DHAKA_AREA_PRESETS,
  PICKUP_WINDOWS,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { authenticateRequest } from "@/lib/server-auth";
import {
  aiLanguageSchema,
  voiceToPostResponseSchema,
} from "@/lib/validations/ai";
import type { WasteCategory } from "@/types/marketplace";

const MAX_AUDIO_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
]);

function normalizeAudioMimeType(rawMime: string, fileName: string): string | null {
  const baseMime = rawMime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (ALLOWED_AUDIO_MIME_TYPES.has(baseMime)) {
    return baseMime;
  }
  if (baseMime === "audio/x-wav") return "audio/wav";
  if (baseMime === "audio/mp3") return "audio/mpeg";
  if (baseMime === "audio/m4a" || baseMime === "audio/x-m4a") return "audio/mp4";

  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "webm") return "audio/webm";
  if (ext === "mp4" || ext === "m4a") return "audio/mp4";
  if (ext === "ogg" || ext === "opus") return "audio/ogg";
  if (ext === "wav") return "audio/wav";
  if (ext === "mp3" || ext === "mpeg") return "audio/mpeg";

  return null;
}

function normalizePickupWindow(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const exact = PICKUP_WINDOWS.find(
    (w) => w.toLowerCase() === trimmed.toLowerCase(),
  );
  if (exact) return exact;

  const lower = trimmed.toLowerCase();
  if (lower.includes("morning") || lower.includes("সকাল")) {
    return PICKUP_WINDOWS[0];
  }
  if (lower.includes("afternoon") || lower.includes("বিকাল") || lower.includes("দুপুর")) {
    return PICKUP_WINDOWS[1];
  }
  if (lower.includes("evening") || lower.includes("সন্ধ্যা") || lower.includes("রাত")) {
    return PICKUP_WINDOWS[2];
  }
  if (lower.includes("flexible") || lower.includes("today") || lower.includes("আজ")) {
    return PICKUP_WINDOWS[3];
  }

  return null;
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD"]);
  if (auth.error) return auth.error;

  if (auth.user.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended.",
      403,
    );
  }

  const rl = await checkRateLimit({
    key: `ai:voice:${auth.user.id}`,
    limit: 15,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "Voice auto-fill limit reached (15 per hour). Please fill in the form manually or try again later.",
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(
      "INVALID_MULTIPART",
      "Expected multipart/form-data payload.",
      400,
    );
  }

  const audioFile = formData.get("audio");
  if (!(audioFile instanceof File)) {
    return errorResponse(
      "MISSING_AUDIO",
      "Record or attach an audio clip to continue.",
      400,
    );
  }

  if (audioFile.size <= 0 || audioFile.size > MAX_AUDIO_UPLOAD_BYTES) {
    return errorResponse(
      "INVALID_AUDIO_SIZE",
      "Audio clip must be between 1 byte and 4 MB.",
      400,
    );
  }

  const mimeType = normalizeAudioMimeType(audioFile.type, audioFile.name);
  if (!mimeType) {
    return errorResponse(
      "UNSUPPORTED_AUDIO_TYPE",
      "Unsupported audio format. Please use WebM, MP4, OGG, WAV, or MPEG.",
      400,
    );
  }

  const langRaw = formData.get("lang");
  const parsedLang = aiLanguageSchema.safeParse(
    typeof langRaw === "string" ? langRaw : undefined,
  );
  const lang = parsedLang.success ? parsedLang.data : "en";

  if (!isAiConfigured()) {
    return errorResponse(
      "AI_UNAVAILABLE",
      "Voice auto-fill is unavailable right now. Please enter the details manually.",
      503,
    );
  }

  try {
    const audioBytes = new Uint8Array(await audioFile.arrayBuffer());
    if (audioBytes.length === 0 || audioBytes.length > MAX_AUDIO_UPLOAD_BYTES) {
      return errorResponse(
        "INVALID_AUDIO_SIZE",
        "Audio clip must be between 1 byte and 4 MB.",
        400,
      );
    }

    const transcriptText = await transcribeAudioWithMistral({
      audioBytes,
      mimeType,
    });

    const langInstruction =
      lang === "bn"
        ? "Write title, description, and rejectionReason (if any) in natural, everyday Bangladeshi Bengali (বাংলা)."
        : "Write title, description, and rejectionReason (if any) in concise, natural Dhaka English.";

    const prompt = [
      "You are a scrap and recyclable-waste intake assistant for ReValue (Dhaka, Bangladesh).",
      "Analyze the user's voice transcript (which may be in Bangla, Banglish, or English) and return a single JSON object with the exact keys listed below.",
      langInstruction,
      "",
      `Voice transcript: ${JSON.stringify(transcriptText)}`,
      "",
      "Allowed pickupWindow values:",
      ...PICKUP_WINDOWS.map((w) => `- "${w}"`),
      "",
      "Common Dhaka areas for areaHint reference:",
      DHAKA_AREA_PRESETS.join(", "),
      "",
      "Required JSON keys:",
      "- transcript: string (clean, accurate transcription of what the user said; empty string if silent)",
      "- isRelevant: boolean (false if the transcript is empty, silent, noise, or unrelated to selling recyclables/scrap)",
      "- rejectionReason: string | null (short polite message in the requested output language if isRelevant is false; otherwise null)",
      "- category: \"PLASTIC\" | \"PAPER_CARDBOARD\" | \"METAL_IRON\" | \"GLASS\" | \"E_WASTE\" (default \"PLASTIC\" if isRelevant is false)",
      "- title: string (concise 3–7 word listing title in the requested output language, or \"\" if isRelevant is false)",
      "- description: string (1–2 practical sentences in the requested output language mentioning items & condition, or \"\" if isRelevant is false)",
      "- estimatedWeightKg: number | null (extracted weight in kg clamped 0.5–500, or null if no weight was mentioned)",
      "- pickupWindow: string | null (exact match to one of the allowed pickupWindow strings above if morning/afternoon/evening/today was mentioned, otherwise null)",
      "- areaHint: string | null (Dhaka area or thana if mentioned, otherwise null)",
    ].join("\n");

    const aiResult = await generateStructuredJsonFromText({
      prompt,
      zodSchema: voiceToPostResponseSchema,
      temperature: 0.2,
    });

    const pickupWindow = normalizePickupWindow(aiResult.pickupWindow);

    let estimatedPayoutRange: { minBdt: number; maxBdt: number } | null = null;
    if (aiResult.isRelevant && aiResult.estimatedWeightKg !== null) {
      const dbRate = await prisma.marketRate.findUnique({
        where: { category: aiResult.category },
      });
      const meta = WASTE_CATEGORY_META[aiResult.category as WasteCategory];
      const minRate = dbRate?.minPriceBdt ?? meta.defaultMin;
      const maxRate = dbRate?.maxPriceBdt ?? meta.defaultMax;

      estimatedPayoutRange = {
        minBdt: Math.round(minRate * aiResult.estimatedWeightKg),
        maxBdt: Math.round(maxRate * aiResult.estimatedWeightKg),
      };
    }

    return successResponse({
      ...aiResult,
      pickupWindow,
      estimatedPayoutRange,
    });
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return errorResponse(
        "AI_UNAVAILABLE",
        "Voice auto-fill is temporarily unavailable. Please fill in the form manually.",
        503,
      );
    }
    if (error instanceof AiParseError) {
      return errorResponse(
        "AI_PARSE_FAILED",
        "Could not interpret the voice note cleanly. Please try again or fill in manually.",
        502,
      );
    }
    console.error("Voice-to-post error:", getErrorMessage(error));
    return errorResponse(
      "AI_UNAVAILABLE",
      "Voice auto-fill is temporarily unavailable. Please fill in the form manually.",
      503,
    );
  }
}
