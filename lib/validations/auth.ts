import { z } from "zod";

export const bangladeshPhoneRegex = /^01[3-9]\d{8}$/;
export const nidRegex = /^(?:\d{10}|\d{13}|\d{17})$/;

const commonRegistrationFields = {
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  phone: z
    .string()
    .trim()
    .regex(bangladeshPhoneRegex, "Enter a valid 11-digit Bangladesh number"),
  email: z.string().trim().email("Enter a valid email address").max(254),
  area: z.string().trim().min(3, "Enter your area or address").max(160),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  confirmPassword: z.string().min(1, "Confirm your password"),
};

export const registerSchema = z
  .discriminatedUnion("role", [
    z.object({
      ...commonRegistrationFields,
      role: z.literal("HOUSEHOLD"),
      businessName: z.string().optional(),
      nidNumber: z.string().optional(),
      serviceRadiusKm: z.coerce.number().int().min(1).max(100).optional(),
    }),
    z.object({
      ...commonRegistrationFields,
      role: z.literal("RECYCLER"),
      businessName: z.string().trim().min(2, "Enter your shop or business name").max(100),
      nidNumber: z
        .string()
        .trim()
        .regex(nidRegex, "NID must contain 10, 13, or 17 digits"),
      serviceRadiusKm: z.coerce.number().int().min(1).max(100),
    }),
  ])
  .superRefine((value, context) => {
    if (value.password !== value.confirmPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Enter your email or phone number")
    .refine(
      (value) => value.includes("@") || bangladeshPhoneRegex.test(value),
      "Enter a valid email address or Bangladesh phone number",
    ),
  password: z.string().min(1, "Enter your password"),
  rememberMe: z.boolean().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterFormInput = z.input<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type LoginFormInput = z.input<typeof loginSchema>;
