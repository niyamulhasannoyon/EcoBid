import assert from "node:assert/strict";
import test from "node:test";
import {
  computeNextRewardProgress,
  formatDeduplicatedValue,
  getBenefitCardState,
} from "../rewards-view";

test("computeNextRewardProgress computes normal progress toward next reward", () => {
  const result = computeNextRewardProgress(120, [
    {
      id: "b1",
      title: "৳300 Utility Bill Discount",
      pointsRequired: 280,
      isActive: true,
      stock: 50,
    },
  ]);

  assert.deepEqual(result, {
    targetTitle: "৳300 Utility Bill Discount",
    remainingPoints: 160,
    progressPercent: 43,
    isUnlocked: false,
  });
});

test("computeNextRewardProgress picks the closest locked active in-stock benefit", () => {
  const result = computeNextRewardProgress(500, [
    { id: "b1", title: "৳50 Mobile Top-up", pointsRequired: 200, isActive: true, stock: 10 },
    { id: "b2", title: "Inactive", pointsRequired: 600, isActive: false, stock: 10 },
    { id: "b3", title: "Sold Out", pointsRequired: 700, isActive: true, stock: 0 },
    { id: "b4", title: "৳100 Voucher", pointsRequired: 1000, isActive: true, stock: null },
    { id: "b5", title: "৳500 Cashout", pointsRequired: 5000, isActive: true, stock: 5 },
  ]);

  assert.deepEqual(result, {
    targetTitle: "৳100 Voucher",
    remainingPoints: 500,
    progressPercent: 50,
    isUnlocked: false,
  });
});

test("computeNextRewardProgress handles all-unlocked state without negative points or >100%", () => {
  const result = computeNextRewardProgress(15000, [
    { id: "b1", title: "৳100 Mobile Top-up", pointsRequired: 5000, isActive: true, stock: 10 },
    { id: "b2", title: "৳200 bKash Cashout", pointsRequired: 10000, isActive: true, stock: 5 },
  ]);

  assert.deepEqual(result, {
    targetTitle: "৳200 bKash Cashout",
    remainingPoints: 0,
    progressPercent: 100,
    isUnlocked: true,
  });
});

test("computeNextRewardProgress returns null for empty, out-of-stock, or zero-point benefits", () => {
  assert.equal(computeNextRewardProgress(100, []), null);
  assert.equal(
    computeNextRewardProgress(100, [
      { id: "b1", title: "Out of stock", pointsRequired: 200, isActive: true, stock: 0 },
      { id: "b2", title: "Zero cost", pointsRequired: 0, isActive: true, stock: 10 },
      { id: "b3", title: "Negative cost", pointsRequired: -50, isActive: true, stock: 10 },
      { id: "b4", title: "Inactive", pointsRequired: 300, isActive: false, stock: 10 },
    ]),
    null,
  );
});

test("computeNextRewardProgress guards negative and non-finite userPoints", () => {
  const negativeResult = computeNextRewardProgress(-250, [
    { id: "b1", title: "৳100 Voucher", pointsRequired: 200, isActive: true, stock: 10 },
  ]);
  assert.deepEqual(negativeResult, {
    targetTitle: "৳100 Voucher",
    remainingPoints: 200,
    progressPercent: 0,
    isUnlocked: false,
  });

  const nanResult = computeNextRewardProgress(Number.NaN, [
    { id: "b1", title: "৳100 Voucher", pointsRequired: 200, isActive: true, stock: 10 },
  ]);
  assert.deepEqual(nanResult, {
    targetTitle: "৳100 Voucher",
    remainingPoints: 200,
    progressPercent: 0,
    isUnlocked: false,
  });
});

test("getBenefitCardState handles REDEEM, LOCKED, SOLD_OUT, and low-stock threshold", () => {
  assert.deepEqual(
    getBenefitCardState({ userPoints: 300, pointsRequired: 280, stock: 50 }),
    { ctaState: "REDEEM", missingPoints: 0, stockBadge: "HIDDEN" },
  );

  assert.deepEqual(
    getBenefitCardState({ userPoints: 0, pointsRequired: 280, stock: 3 }),
    { ctaState: "LOCKED", missingPoints: 280, stockBadge: "LOW" },
  );

  // Threshold boundary: stock === 5 is LOW, stock === 6 is HIDDEN, stock === null is HIDDEN
  assert.equal(
    getBenefitCardState({ userPoints: 500, pointsRequired: 280, stock: 5 }).stockBadge,
    "LOW",
  );
  assert.equal(
    getBenefitCardState({ userPoints: 500, pointsRequired: 280, stock: 6 }).stockBadge,
    "HIDDEN",
  );
  assert.equal(
    getBenefitCardState({ userPoints: 500, pointsRequired: 280, stock: null }).stockBadge,
    "HIDDEN",
  );

  // Sold out overrides user points
  assert.deepEqual(
    getBenefitCardState({ userPoints: 1000, pointsRequired: 280, stock: 0 }),
    { ctaState: "SOLD_OUT", missingPoints: 0, stockBadge: "HIDDEN" },
  );
});

test("getBenefitCardState guards negative and invalid inputs", () => {
  assert.deepEqual(
    getBenefitCardState({ userPoints: -50, pointsRequired: 200, stock: 10 }),
    { ctaState: "LOCKED", missingPoints: 200, stockBadge: "HIDDEN" },
  );
  assert.deepEqual(
    getBenefitCardState({ userPoints: Number.NaN, pointsRequired: -10, stock: null }),
    { ctaState: "REDEEM", missingPoints: 0, stockBadge: "HIDDEN" },
  );
});

test("formatDeduplicatedValue suppresses duplicate ৳ prefix and invalid values", () => {
  assert.equal(formatDeduplicatedValue("৳300 Utility Bill Discount", 300), null);
  assert.equal(formatDeduplicatedValue("  ৳১০০ মোবাইল রিচার্জ", 100), null);
  assert.equal(formatDeduplicatedValue("Utility Bill Discount", 300), "৳300");
  assert.equal(formatDeduplicatedValue("Utility Bill Discount", null), null);
  assert.equal(formatDeduplicatedValue("Utility Bill Discount", 0), null);
});
