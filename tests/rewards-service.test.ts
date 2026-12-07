import { describe, expect, it } from "vitest";
import {
  estimateCollectorPoints,
  estimateHouseholdPoints,
  MIN_TOPUP_BDT,
  MIN_TOPUP_POINTS,
  POINTS_PER_REWARD_BDT,
} from "@/lib/rewards-service";
import { createBenefitSchema } from "@/lib/validations/rewards";

describe("EcoBid Rewards & Top-up rules", () => {
  it("awards 1 point per BDT for household sales (1000 BDT -> 1000 pts)", () => {
    expect(estimateHouseholdPoints(20, 50, 1)).toBe(1000);
  });

  it("awards collector points based on Taka value (1000 BDT * 0.5 -> 500 pts)", () => {
    expect(estimateCollectorPoints(1000, 0.5, 0)).toBe(500);
    expect(estimateCollectorPoints(1000, 1, 0)).toBe(1000);
  });

  it("uses 1000 pts = 10 BDT ratio and enforces minimum 100 BDT (10000 pts) top-up", () => {
    expect(POINTS_PER_REWARD_BDT).toBe(100);
    expect(MIN_TOPUP_BDT).toBe(100);
    expect(MIN_TOPUP_POINTS).toBe(10000);

    const tooLowBdt = createBenefitSchema.safeParse({
      titleEn: "৳50 Mobile Top-up",
      titleBn: "৳৫০ মোবাইল টপআপ",
      descriptionEn: "Below minimum top-up",
      descriptionBn: "ন্যূনতম সীমার নিচে",
      benefitType: "MOBILE_RECHARGE",
      pointsRequired: 5000,
      monetaryValueBdt: 50,
      targetRole: "ALL",
    });
    expect(tooLowBdt.success).toBe(false);

    const validTopup = createBenefitSchema.safeParse({
      titleEn: "৳100 Mobile Top-up",
      titleBn: "৳১০০ মোবাইল টপআপ",
      descriptionEn: "Minimum ৳100 mobile top-up",
      descriptionBn: "ন্যূনতম ৳১০০ মোবাইল টপআপ",
      benefitType: "MOBILE_RECHARGE",
      pointsRequired: 10000,
      monetaryValueBdt: 100,
      targetRole: "ALL",
    });
    expect(validTopup.success).toBe(true);
  });
});
