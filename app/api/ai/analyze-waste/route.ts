import { NextRequest } from "next/server";
import {
  AiParseError,
  AiUnavailableError,
  generateStructuredJsonFromImage,
  InvalidImageSourceError,
  isAiConfigured,
  resolveStoredImageBytes,
} from "@/lib/ai";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { WASTE_CATEGORIES, WASTE_CATEGORY_META } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { authenticateRequest } from "@/lib/server-auth";
import {
  detectImageMimeType,
  MAX_IMAGE_UPLOAD_BYTES,
  type AllowedImageMime,
} from "@/lib/storage";
import {
  aiLanguageSchema,
  analyzeWasteAiOutputSchema,
  analyzeWasteJsonInputSchema,
} from "@/lib/validations/ai";
import type { WasteCategory } from "@/types/marketplace";

function roundAndClampWeight(rawWeight: number): number {
  const rounded = Math.round(rawWeight * 2) / 2;
  return Math.max(0.5, Math.min(500, rounded));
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
    key: `ai:waste:${auth.user.id}`,
    limit: 15,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "Photo analysis limit reached (15 per hour). Please fill in the form manually or try again later.",
    );
  }

  let imageBytes: Uint8Array;
  let mimeType: AllowedImageMime;
  let lang: "en" | "bn" = "en";

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("multipart/form-data")) {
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

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return errorResponse(
        "MISSING_FILE",
        "Attach a waste photo to analyze.",
        400,
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
      return errorResponse(
        "FILE_TOO_LARGE",
        "Image must be 2 MB or smaller.",
        400,
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectImageMimeType(bytes);
    if (!detected) {
      return errorResponse(
        "UNSUPPORTED_IMAGE_TYPE",
        "Only valid JPEG, PNG, or WebP images are allowed.",
        400,
      );
    }

    const langRaw = formData.get("lang");
    const parsedLang = aiLanguageSchema.safeParse(
      typeof langRaw === "string" ? langRaw : undefined,
    );
    lang = parsedLang.success ? parsedLang.data : "en";
    imageBytes = bytes;
    mimeType = detected;
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
    }

    const parsedInput = analyzeWasteJsonInputSchema.safeParse(body);
    if (!parsedInput.success) {
      return validationErrorResponse(parsedInput.error);
    }

    lang = parsedInput.data.lang;
    try {
      const resolved = await resolveStoredImageBytes(parsedInput.data.imageUrl);
      imageBytes = resolved.bytes;
      mimeType = resolved.mimeType;
    } catch (error) {
      if (error instanceof InvalidImageSourceError) {
        return errorResponse("INVALID_IMAGE_SOURCE", error.message, 400);
      }
      return errorResponse(
        "INVALID_IMAGE_SOURCE",
        "Unable to load the selected image.",
        400,
      );
    }
  }

  if (!isAiConfigured()) {
    return errorResponse(
      "AI_UNAVAILABLE",
      "Photo auto-fill is unavailable right now. Please enter the details manually.",
      503,
    );
  }

  try {
    const dbRates = await prisma.marketRate.findMany();
    const rateMap = new Map<WasteCategory, { min: number; max: number }>();
    for (const cat of WASTE_CATEGORIES) {
      const meta = WASTE_CATEGORY_META[cat];
      rateMap.set(cat, { min: meta.defaultMin, max: meta.defaultMax });
    }
    for (const r of dbRates) {
      rateMap.set(r.category, { min: r.minPriceBdt, max: r.maxPriceBdt });
    }

    const rateLines = WASTE_CATEGORIES.map((cat) => {
      const r = rateMap.get(cat)!;
      return `- ${cat}: ৳${r.min}–৳${r.max} per kg`;
    }).join("\n");

    const langInstruction =
      lang === "bn"
        ? "Write title, description, and rejectionReason (if any) in natural, everyday Bangladeshi Bengali (বাংলা)."
        : "Write title, description, and rejectionReason (if any) in concise, natural Dhaka English.";

    const prompt = [
      "You are a scrap and recyclable-waste intake assistant for ReValue (Dhaka, Bangladesh).",
      "Inspect the uploaded photo and return structured JSON describing the recyclable items.",
      langInstruction,
      "",
      "Current Dhaka market rates for context:",
      rateLines,
      "",
      "Return a single JSON object with these exact keys:",
      '{ "isRecyclable": boolean, "rejectionReason": string | null, "category": "PLASTIC" | "PAPER_CARDBOARD" | "METAL_IRON" | "GLASS" | "E_WASTE", "title": string, "description": string, "estimatedWeightKg": number, "condition": "CLEAN_SORTED" | "MIXED" | "NEEDS_SORTING", "confidence": "HIGH" | "MEDIUM" | "LOW" }',
      "",
      "Rules:",
      "- Set isRecyclable to false if the photo is a selfie, blank wall, food waste, hazardous/medical waste, or unrelated/inappropriate content. Provide a polite short rejectionReason in the requested language.",
      "- If isRecyclable is true, set rejectionReason to null.",
      "- Pick the single best matching category from PLASTIC, PAPER_CARDBOARD, METAL_IRON, GLASS, E_WASTE.",
      "- title: concise 3–7 word listing title.",
      "- description: 1–2 practical sentences describing visible items, sorting state, and cleanliness.",
      "- estimatedWeightKg: realistic conservative weight estimate in kg (number between 0.5 and 500, rounded to nearest 0.5).",
      "- condition: CLEAN_SORTED, MIXED, or NEEDS_SORTING.",
      "- confidence: HIGH, MEDIUM, or LOW.",
    ].join("\n");

    const aiResult = await generateStructuredJsonFromImage({
      prompt,
      imageBytes,
      mimeType,
      zodSchema: analyzeWasteAiOutputSchema,
      temperature: 0.2,
    });

    const estimatedWeightKg = roundAndClampWeight(aiResult.estimatedWeightKg);
    const categoryRate = rateMap.get(aiResult.category) ?? {
      min: WASTE_CATEGORY_META[aiResult.category].defaultMin,
      max: WASTE_CATEGORY_META[aiResult.category].defaultMax,
    };

    const estimatedPayoutRange = {
      minBdt: Math.round(categoryRate.min * estimatedWeightKg),
      maxBdt: Math.round(categoryRate.max * estimatedWeightKg),
    };

    return successResponse({
      ...aiResult,
      estimatedWeightKg,
      estimatedPayoutRange,
    });
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return errorResponse(
        "AI_UNAVAILABLE",
        "Photo auto-fill is temporarily unavailable. Please fill in the form manually.",
        503,
      );
    }
    if (error instanceof AiParseError) {
      return errorResponse(
        "AI_PARSE_FAILED",
        "Could not interpret the photo cleanly. Please fill in the form manually.",
        502,
      );
    }
    console.error("Analyze waste error:", getErrorMessage(error));
    return errorResponse(
      "AI_UNAVAILABLE",
      "Photo auto-fill is temporarily unavailable. Please fill in the form manually.",
      503,
    );
  }
}
