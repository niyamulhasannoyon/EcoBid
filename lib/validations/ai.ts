import { z } from "zod";
import { wasteCategorySchema } from "@/lib/validations/marketplace";

export const aiLanguageSchema = z.enum(["en", "bn"]).default("en");

export const analyzeWasteJsonInputSchema = z.object({
  imageUrl: z
    .string()
    .trim()
    .min(1, "Image URL is required")
    .max(1024, "Image URL is too long"),
  lang: aiLanguageSchema,
});

export const wasteConditionSchema = z.enum([
  "CLEAN_SORTED",
  "MIXED",
  "NEEDS_SORTING",
]);

export const aiConfidenceSchema = z.enum(["HIGH", "MEDIUM", "LOW"]);

export const analyzeWasteAiOutputSchema = z.object({
  isRecyclable: z.boolean(),
  rejectionReason: z.string().trim().max(300).nullable(),
  category: wasteCategorySchema,
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(600),
  estimatedWeightKg: z.number().finite().min(0.1).max(5000),
  condition: wasteConditionSchema,
  confidence: aiConfidenceSchema,
});

export type AnalyzeWasteAiOutput = z.infer<typeof analyzeWasteAiOutputSchema>;

export const nidImageQualitySchema = z.enum([
  "CLEAR",
  "BLURRY",
  "CROPPED",
  "UNREADABLE",
]);

export const nidOcrAiOutputSchema = z.object({
  isBangladeshNid: z.boolean(),
  imageQuality: nidImageQualitySchema,
  extractedNameEn: z.string().trim().max(160).nullable(),
  extractedNameBn: z.string().trim().max(160).nullable(),
  extractedNidDigits: z.string().trim().max(64).nullable(),
  warnings: z.array(z.string().trim().max(200)).max(8).default([]),
  summary: z.string().trim().min(1).max(320),
});

export type NidOcrAiOutput = z.infer<typeof nidOcrAiOutputSchema>;

function normalizeAiWasteCategory(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (
    upper === "PLASTIC" ||
    upper === "PAPER_CARDBOARD" ||
    upper === "METAL_IRON" ||
    upper === "GLASS" ||
    upper === "E_WASTE"
  ) {
    return upper;
  }
  if (upper.includes("PLASTIC") || upper.includes("PET")) return "PLASTIC";
  if (upper.includes("PAPER") || upper.includes("CARDBOARD") || upper.includes("CARTON")) {
    return "PAPER_CARDBOARD";
  }
  if (upper.includes("METAL") || upper.includes("IRON") || upper.includes("STEEL") || upper.includes("ALUMINUM")) {
    return "METAL_IRON";
  }
  if (upper.includes("GLASS")) return "GLASS";
  if (upper.includes("E_WASTE") || upper.includes("EWASTE") || upper.includes("ELECTRONIC")) {
    return "E_WASTE";
  }
  return upper;
}

function normalizeOptionalNullableString(maxLen: number) {
  return z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (typeof val !== "string") return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
    });
}

function normalizeEstimatedWeightKg(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.trim()) : NaN;
  if (!Number.isFinite(num) || num <= 0) return null;
  const rounded = Math.round(num * 2) / 2;
  return Math.max(0.5, Math.min(500, rounded));
}

export const voiceToPostResponseSchema = z.object({
  spokenLanguage: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val): "bn" | "en" | undefined => {
      if (typeof val !== "string") return undefined;
      const lower = val.trim().toLowerCase();
      if (lower === "bn" || lower === "bangla" || lower === "bengali") return "bn";
      if (lower === "en" || lower === "english") return "en";
      return undefined;
    }),
  transcript: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => (typeof val === "string" ? val.trim().slice(0, 1000) : "")),
  isRelevant: z.boolean(),
  rejectionReason: normalizeOptionalNullableString(300),
  category: z.preprocess(normalizeAiWasteCategory, wasteCategorySchema),
  title: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => (typeof val === "string" ? val.trim().slice(0, 120) : "")),
  description: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => (typeof val === "string" ? val.trim().slice(0, 600) : "")),
  estimatedWeightKg: z
    .unknown()
    .optional()
    .transform(normalizeEstimatedWeightKg),
  pickupWindow: normalizeOptionalNullableString(80),
  areaHint: normalizeOptionalNullableString(120),
});

export type VoiceToPostResponse = z.infer<typeof voiceToPostResponseSchema>;

export const bidAdviceInputSchema = z.object({
  postId: z.string().trim().min(1, "Post ID is required").max(100),
  lang: aiLanguageSchema,
});

export const marketVerdictSchema = z.enum([
  "STRONG_OFFER",
  "FAIR_OFFER",
  "WAIT_FOR_MORE",
]);

export type MarketVerdict = z.infer<typeof marketVerdictSchema>;

export const bidAdviceResponseSchema = z.object({
  recommendedBidId: z.string().trim().min(1).max(100),
  marketVerdict: marketVerdictSchema,
  headline: z.string().trim().min(1).max(140),
  summary: z.string().trim().min(1).max(500),
  cautionNote: z.string().trim().max(240).nullable(),
});

export type BidAdviceResponse = z.infer<typeof bidAdviceResponseSchema>;
