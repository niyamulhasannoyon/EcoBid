import { NextRequest } from "next/server";
import {
  AiParseError,
  AiUnavailableError,
  analyzeAudioToJsonWithMistral,
  generateStructuredJsonFromText,
  isAiConfigured,
  isMistralAudioChatSupportedMime,
  isMistralConfigured,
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
  type VoiceToPostResponse,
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
  if (
    baseMime === "audio/x-wav" ||
    baseMime === "audio/wave" ||
    baseMime === "audio/x-pn-wav"
  ) {
    return "audio/wav";
  }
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
  if (
    lower.includes("morning") ||
    lower.includes("সকাল") ||
    lower.includes("শোকাল")
  ) {
    return PICKUP_WINDOWS[0];
  }
  if (
    lower.includes("afternoon") ||
    lower.includes("বিকাল") ||
    lower.includes("বিকেল") ||
    lower.includes("দুপুর")
  ) {
    return PICKUP_WINDOWS[1];
  }
  if (
    lower.includes("evening") ||
    lower.includes("সন্ধ্যা") ||
    lower.includes("রাত")
  ) {
    return PICKUP_WINDOWS[2];
  }
  if (lower.includes("flexible") || lower.includes("today") || lower.includes("আজ")) {
    return PICKUP_WINDOWS[3];
  }

  return null;
}

function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function buildVoiceSharedInstructions(fallbackLang: "en" | "bn"): string[] {
  const silentFallbackDesc =
    fallbackLang === "bn"
      ? "Write rejectionReason in Bengali (বাংলা) if the audio is completely silent or unintelligible."
      : "Write rejectionReason in English if the audio is completely silent or unintelligible.";

  return [
    "You are a scrap and recyclable-waste intake assistant for ReValue (Dhaka, Bangladesh).",
    "Speakers in Bangladesh speak either English OR Bangladeshi Bengali (Bangla / Banglish) — NEVER Hindi.",
    "CRITICAL RULE — DO NOT TRANSLATE ACROSS LANGUAGES:",
    "- Match the output language strictly to the language the speaker actually spoke:",
    "- Case A (Spoken in English, e.g. \"I have 10 kg plastic bottles, morning pickup\"):",
    "  * DO NOT translate to Bangla.",
    "  * Set spokenLanguage to \"en\".",
    "  * Write transcript, title, description, and rejectionReason (if any) in concise, natural English.",
    "- Case B (Spoken in Bangla or Banglish, e.g. \"আমার কাছে ১০ কেজি প্লাস্টিক বোতল আছে\" or \"amar kache 10 kg plastic bottle ache\"):",
    "  * DO NOT translate to English and NEVER output Hindi/Devanagari script.",
    "  * Set spokenLanguage to \"bn\".",
    "  * Write transcript, title, description, and rejectionReason (if any) in clean, natural Bangladeshi Bengali (বাংলা).",
    `- ${silentFallbackDesc}`,
    "- NEVER output Hindi or Devanagari characters (अ-ह) anywhere in the JSON.",
    "",
    "Context for Dhaka pickup times & areas:",
    "- Morning / সকাল -> \"Morning (8 AM – 12 PM)\"; Afternoon / দুপুর / বিকাল / বিকেল -> \"Afternoon (12 PM – 4 PM)\"; Evening / সন্ধ্যা / রাত -> \"Evening (4 PM – 8 PM)\"; Today / Flexible / আজ -> \"Flexible Today\".",
    `- Dhaka areas: ${DHAKA_AREA_PRESETS.join(", ")}`,
    "",
    "Allowed pickupWindow values (exact string or null):",
    ...PICKUP_WINDOWS.map((w) => `- "${w}"`),
    "",
    "Required JSON keys:",
    "- spokenLanguage: \"bn\" | \"en\"",
    "- transcript: string (clean, accurate transcription in Bengali script if Bangla, or English if English; empty string if silent)",
    "- isRelevant: boolean (false if silent, noise, or unrelated to selling recyclables/scrap)",
    "- rejectionReason: string | null (short polite message in spokenLanguage if isRelevant is false; otherwise null)",
    "- category: \"PLASTIC\" | \"PAPER_CARDBOARD\" | \"METAL_IRON\" | \"GLASS\" | \"E_WASTE\" (default \"PLASTIC\" if isRelevant is false)",
    "- title: string (concise 3–7 word listing title in spokenLanguage, or \"\" if isRelevant is false)",
    "- description: string (1–2 practical, well-formed sentences in spokenLanguage mentioning items & condition/pickup, or \"\" if isRelevant is false)",
    "- estimatedWeightKg: number | null (extracted weight in kg clamped 0.5–500, or null if no weight was mentioned)",
    "- pickupWindow: string | null (exact match to one of the allowed pickupWindow strings above if morning/afternoon/evening/today was mentioned, otherwise null)",
    "- areaHint: string | null (Dhaka area or thana if mentioned, otherwise null)",
  ];
}

function buildVoiceAudioPrompt(fallbackLang: "en" | "bn"): string {
  return [
    ...buildVoiceSharedInstructions(fallbackLang),
    "",
    "Listen carefully to the attached audio clip and return a single valid JSON object with the exact keys above.",
  ].join("\n");
}

function buildVoiceTranscriptPrompt(
  transcriptText: string,
  fallbackLang: "en" | "bn",
): string {
  return [
    ...buildVoiceSharedInstructions(fallbackLang),
    "",
    "IMPORTANT: The raw speech-to-text transcript below may have phonetically written Bangla speech in Hindi/Devanagari script (e.g. 'अमार काछे दोश केजी प्लास्टिक' means 'আমার কাছে ১০ কেজি প্লাস্টিক') or Romanized Banglish. Treat any Devanagari phonetic Bangla as Bangla (\"bn\") and convert it cleanly into Bengali script (বাংলা)!",
    "",
    `Raw voice transcript: ${JSON.stringify(transcriptText)}`,
  ].join("\n");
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

    let aiResult: VoiceToPostResponse | null = null;

    if (isMistralAudioChatSupportedMime(mimeType) && isMistralConfigured()) {
      try {
        aiResult = await analyzeAudioToJsonWithMistral({
          audioBytes,
          mimeType,
          prompt: buildVoiceAudioPrompt(lang),
          zodSchema: voiceToPostResponseSchema,
          temperature: 0.1,
        });
      } catch (err) {
        console.warn(
          "Direct Mistral audio analysis fallback triggered:",
          getErrorMessage(err),
        );
      }
    }

    if (!aiResult) {
      const transcriptText = await transcribeAudioWithMistral({
        audioBytes,
        mimeType,
      });

      if (!transcriptText.trim()) {
        return successResponse({
          spokenLanguage: lang,
          transcript: "",
          isRelevant: false,
          rejectionReason:
            lang === "bn"
              ? "কোনো কথা শোনা যায়নি। অনুগ্রহ করে আবার বলুন।"
              : "No speech was heard in the recording. Please speak clearly and try again.",
          category: "PLASTIC" as WasteCategory,
          title: "",
          description: "",
          estimatedWeightKg: null,
          pickupWindow: null,
          areaHint: null,
          estimatedPayoutRange: null,
        });
      }

      aiResult = await generateStructuredJsonFromText({
        prompt: buildVoiceTranscriptPrompt(transcriptText, lang),
        zodSchema: voiceToPostResponseSchema,
        temperature: 0.1,
        preferMistral: true,
      });
    }

    // Defensive repair if any Devanagari/Hindi characters leaked into output
    if (
      containsDevanagari(aiResult.transcript) ||
      containsDevanagari(aiResult.title) ||
      containsDevanagari(aiResult.description) ||
      (aiResult.rejectionReason && containsDevanagari(aiResult.rejectionReason))
    ) {
      aiResult = await generateStructuredJsonFromText({
        prompt: buildVoiceTranscriptPrompt(
          aiResult.transcript || aiResult.description || aiResult.title,
          "bn",
        ),
        zodSchema: voiceToPostResponseSchema,
        temperature: 0.1,
        preferMistral: true,
      });
    }

    const pickupWindow =
      normalizePickupWindow(aiResult.pickupWindow) ??
      normalizePickupWindow(aiResult.transcript) ??
      normalizePickupWindow(aiResult.description);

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
