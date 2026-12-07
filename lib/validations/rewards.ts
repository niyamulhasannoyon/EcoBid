import { z } from "zod";
import { normalizeWhitespace } from "@/lib/validations/auth";
import { wasteCategorySchema } from "@/lib/validations/marketplace";

export const benefitTypeSchema = z.enum([
  "CASH_BKASH",
  "CASH_NAGAD",
  "MOBILE_RECHARGE",
  "VOUCHER",
  "BILL_DISCOUNT",
  "COLLECTOR_PERK",
]);

export const benefitTargetRoleSchema = z.enum(["ALL", "HOUSEHOLD", "COLLECTOR"]);

export const redemptionStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "FULFILLED",
  "REJECTED",
]);

export const createHubSchema = z.object({
  name: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2, "Enter hub name").max(100)),
  area: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2, "Enter hub area").max(120)),
  address: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(4, "Enter hub address").max(220)),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lng: z.number().finite().min(-180).max(180).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateHubSchema = createHubSchema.partial();

export const createBulkSaleSchema = z.object({
  hubId: z.string().trim().min(1, "Select a hub"),
  category: wasteCategorySchema,
  buyerName: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2, "Enter buyer name").max(120)),
  buyerContact: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(3, "Enter buyer contact").max(120)),
  weightSoldKg: z.coerce
    .number()
    .finite()
    .min(0.1, "Weight sold must be at least 0.1 kg")
    .max(100000),
  pricePerKgBdt: z.coerce
    .number()
    .finite()
    .min(0.5, "Price per kg must be at least ৳0.5")
    .max(50000),
  notes: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().max(400))
    .optional()
    .or(z.literal("")),
});

export const updateRewardConfigSchema = z.object({
  householdPointsPerBdt: z.coerce.number().finite().min(0.1).max(100),
  collectorPointsPerBdt: z.coerce.number().finite().min(0.1).max(100),
  collectorPointsPerKg: z.coerce.number().finite().min(0.1).max(500).optional(),
  collectorBasePickupPoints: z.coerce.number().int().min(0).max(1000),
});

const baseCreateBenefitSchema = z.object({
  titleEn: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2).max(120)),
  titleBn: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(2).max(120)),
  descriptionEn: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(4).max(400)),
  descriptionBn: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().min(4).max(400)),
  benefitType: benefitTypeSchema,
  pointsRequired: z.coerce.number().int().min(1).max(1000000),
  monetaryValueBdt: z.coerce.number().finite().min(1).max(1000000).nullable().optional(),
  targetRole: benefitTargetRoleSchema.default("ALL"),
  stock: z.coerce.number().int().min(0).max(1000000).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const createBenefitSchema = baseCreateBenefitSchema.superRefine(
  (data, ctx) => {
    if (data.benefitType === "MOBILE_RECHARGE") {
      if (data.monetaryValueBdt == null || data.monetaryValueBdt < 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["monetaryValueBdt"],
          message: "Minimum mobile top-up is ৳100.",
        });
      }
      if (data.pointsRequired < 10000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pointsRequired"],
          message:
            "Minimum mobile top-up requires at least 10,000 points (৳100 at 1,000 pts = ৳10).",
        });
      }
    }
  },
);

export const updateBenefitSchema = baseCreateBenefitSchema.partial();

export const redeemBenefitSchema = z.object({
  benefitId: z.string().trim().min(1, "Select a benefit to redeem"),
  payoutAccount: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().max(120))
    .optional()
    .or(z.literal("")),
});

export const processRedemptionSchema = z.object({
  status: z.enum(["APPROVED", "FULFILLED", "REJECTED"]),
  adminNote: z
    .string()
    .transform(normalizeWhitespace)
    .pipe(z.string().max(300))
    .optional()
    .or(z.literal("")),
});
