import { z } from "zod";
import { normalizeWhitespace } from "@/lib/validations/auth";

export const wasteCategorySchema = z.enum([
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
]);

export const paymentMethodSchema = z.enum(["CASH", "BKASH", "NAGAD"]);

const MAX_IMAGE_BYTES = 1_572_864; // 1.5 MB decoded limit per compressed photo
const DATA_IMAGE_REGEX =
  /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;

export function isValidWastePhoto(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" && trimmed.length <= 1024;
    } catch {
      return false;
    }
  }

  const match = DATA_IMAGE_REGEX.exec(trimmed);
  if (!match) return false;

  const base64Body = match[2];
  if (base64Body.length < 32) return false;
  const padding = base64Body.endsWith("==")
    ? 2
    : base64Body.endsWith("=")
      ? 1
      : 0;
  const decodedBytes = Math.floor((base64Body.length * 3) / 4) - padding;
  return decodedBytes >= 32 && decodedBytes <= MAX_IMAGE_BYTES;
}

export const wastePhotoSchema = z
  .string()
  .trim()
  .max(2_200_000, "Compressed photo exceeds 1.5 MB limit")
  .refine(
    isValidWastePhoto,
    "Each photo must be a valid JPEG, PNG, or WebP image (max 1.5 MB)",
  );

export const createWastePostSchema = z.object({
  category: wasteCategorySchema,
  title: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3, "Enter a short listing title").max(100)),
  description: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(5, "Describe the material condition").max(500)),
  estimatedWeightKg: z.coerce
    .number()
    .finite()
    .min(0.5, "Minimum estimated weight is 0.5 kg")
    .max(5000, "Maximum estimated weight is 5,000 kg"),
  photos: z
    .array(wastePhotoSchema)
    .max(3, "You can upload up to 3 photos")
    .default([]),
  address: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(4, "Enter your street / house pickup address").max(200)),
  area: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3, "Enter your area or thana").max(120)),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lng: z.number().finite().min(-180).max(180).nullable().optional(),
  pickupWindow: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3, "Select a pickup window").max(80)),
});

export const placeBidSchema = z.object({
  pricePerKg: z.coerce
    .number()
    .finite()
    .min(1, "Offer must be at least ৳1/kg")
    .max(5000, "Offer cannot exceed ৳5,000/kg"),
  note: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().max(240))
    .optional()
    .or(z.literal("")),
  pickupEta: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().max(80))
    .optional()
    .or(z.literal("")),
});

export const acceptBidSchema = z.object({
  bidId: z.string().trim().min(1, "Select a bid to accept"),
});

export const completePostPickupSchema = z.object({
  actualWeightKg: z.coerce
    .number()
    .finite()
    .min(0.1, "Actual weight must be at least 0.1 kg")
    .max(10000, "Actual weight exceeds maximum"),
  paymentMethod: paymentMethodSchema,
  pickupOtp: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Enter the 4-digit pickup OTP from the household"),
});

export const completePickupSchema = completePostPickupSchema.extend({
  postId: z.string().min(1),
});

export const createRatingSchema = z.object({
  postId: z.string().min(1),
  score: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().max(300))
    .optional()
    .or(z.literal("")),
});

export const createDisputeSchema = z.object({
  postId: z.string().min(1),
  reason: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3).max(120)),
  details: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(5, "Describe what happened").max(600)),
});

export const adminVerifyRecyclerSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
});

export const adminMarketRateSchema = z
  .object({
    category: wasteCategorySchema,
    minPriceBdt: z.coerce.number().finite().min(1).max(10000),
    maxPriceBdt: z.coerce.number().finite().min(1).max(20000),
  })
  .refine((v) => v.maxPriceBdt >= v.minPriceBdt, {
    message: "Maximum price must be greater than or equal to minimum price",
    path: ["maxPriceBdt"],
  });

export const adminDisputeResolveSchema = z.object({
  status: z.enum(["OPEN", "RESOLVED"]),
});
