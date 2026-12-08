import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCategoryStatsFromAggregates,
  CATEGORY_ORDER,
  getAuditTargetTypeAliases,
  normalizeAuditTargetType,
} from "../admin-audit-filter";

test("normalizeAuditTargetType maps legacy and uppercase aliases to canonical tokens", () => {
  assert.equal(normalizeAuditTargetType("BulkSaleBatch"), "BULK_SALE");
  assert.equal(normalizeAuditTargetType("  bulk_sale "), "BULK_SALE");
  assert.equal(normalizeAuditTargetType("Hub"), "HUB");
  assert.equal(normalizeAuditTargetType("hub"), "HUB");
  assert.equal(normalizeAuditTargetType("RewardBenefit"), "REWARD_BENEFIT");
  assert.equal(normalizeAuditTargetType("RewardRedemption"), "REWARD_REDEMPTION");
  assert.equal(normalizeAuditTargetType("RewardConfig"), "REWARD_CONFIG");
  assert.equal(normalizeAuditTargetType("user"), "USER");
});

test("normalizeAuditTargetType returns null for ALL, null, empty, and whitespace-only inputs", () => {
  assert.equal(normalizeAuditTargetType(null), null);
  assert.equal(normalizeAuditTargetType(""), null);
  assert.equal(normalizeAuditTargetType("   \t\n "), null);
  assert.equal(normalizeAuditTargetType("ALL"), null);
  assert.equal(normalizeAuditTargetType(" all "), null);
});

test("getAuditTargetTypeAliases includes both canonical and legacy variants", () => {
  const bulkAliases = getAuditTargetTypeAliases("BULK_SALE");
  assert.ok(bulkAliases.includes("BULK_SALE"));
  assert.ok(bulkAliases.includes("BulkSaleBatch"));

  const benefitAliases = getAuditTargetTypeAliases("REWARD_BENEFIT");
  assert.ok(benefitAliases.includes("REWARD_BENEFIT"));
  assert.ok(benefitAliases.includes("RewardBenefit"));

  const redemptionAliases = getAuditTargetTypeAliases("REWARD_REDEMPTION");
  assert.ok(redemptionAliases.includes("REWARD_REDEMPTION"));
  assert.ok(redemptionAliases.includes("RewardRedemption"));

  const configAliases = getAuditTargetTypeAliases("REWARD_CONFIG");
  assert.ok(configAliases.includes("REWARD_CONFIG"));
  assert.ok(configAliases.includes("RewardConfig"));

  assert.deepEqual(getAuditTargetTypeAliases("POST"), ["POST"]);
});

test("buildCategoryStatsFromAggregates returns all 5 zero-filled categories when aggregates are empty", () => {
  const result = buildCategoryStatsFromAggregates({
    postsByCategory: [],
    collectionsByCategory: [],
    hubInventoryByCategory: [],
  });

  assert.equal(result.length, 5);
  assert.deepEqual(
    result.map((item) => item.category),
    [...CATEGORY_ORDER],
  );
  for (const item of result) {
    assert.equal(item.postCount, 0);
    assert.equal(item.completedCount, 0);
    assert.equal(item.totalWeightKg, 0);
    assert.equal(item.totalAmountBdt, 0);
    assert.equal(item.hubAvailableKg, 0);
  }
});

test("buildCategoryStatsFromAggregates safely converts BigInt and rounds weights without JSON crash", () => {
  const result = buildCategoryStatsFromAggregates({
    postsByCategory: [
      { category: "PLASTIC", _count: { _all: BigInt(14) } },
      { category: "E_WASTE", _count: { _all: 3 } },
    ],
    collectionsByCategory: [
      {
        category: "PLASTIC",
        completedCount: BigInt(9),
        totalWeightKg: 42.34,
        totalAmountBdt: 1270.6,
      },
      {
        category: "GLASS",
        completedCount: null,
        totalWeightKg: null,
        totalAmountBdt: null,
      },
    ],
    hubInventoryByCategory: [
      { category: "PLASTIC", _sum: { availableWeightKg: 18.26 } },
      { category: "METAL_IRON", _sum: { availableWeightKg: null } },
    ],
  });

  const serialized = JSON.stringify(result);
  assert.ok(serialized.length > 0);

  const plastic = result.find((item) => item.category === "PLASTIC");
  assert.deepEqual(plastic, {
    category: "PLASTIC",
    postCount: 14,
    completedCount: 9,
    totalWeightKg: 42.3,
    totalAmountBdt: 1271,
    hubAvailableKg: 18.3,
  });

  const glass = result.find((item) => item.category === "GLASS");
  assert.deepEqual(glass, {
    category: "GLASS",
    postCount: 0,
    completedCount: 0,
    totalWeightKg: 0,
    totalAmountBdt: 0,
    hubAvailableKg: 0,
  });
});
