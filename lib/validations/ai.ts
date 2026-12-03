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

export const voiceToPostResponseSchema = z.object({
  transcript: z.string().trim().max(1000),
  isRelevant: z.boolean(),
  rejectionReason: z.string().trim().max(300).nullable(),
  category: wasteCategorySchema,
  title: z.string().trim().max(120),
  description: z.string().trim().max(600),
  estimatedWeightKg: z
    .number()
    .finite()
    .nullable()
    .transform((val) => {
      if (val === null) return null;
      const rounded = Math.round(val * 2) / 2;
      return Math.max(0.5, Math.min(500, rounded));
    }),
  pickupWindow: z.string().trim().max(80).nullable(),
  areaHint: z.string().trim().max(120).nullable(),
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
