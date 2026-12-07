import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWeakEtag,
  isEtagMatch,
  toCompactFeedPost,
} from "../payload-opt";

test("buildWeakEtag produces deterministic W/\"16-hex\" regardless of key order", () => {
  const first = buildWeakEtag({
    a: 1,
    b: { y: "two", x: true },
    list: [{ k2: 2, k1: 1 }],
  });
  const second = buildWeakEtag({
    list: [{ k1: 1, k2: 2 }],
    b: { x: true, y: "two" },
    a: 1,
  });

  assert.match(first, /^W\/"[0-9a-f]{16}"$/);
  assert.equal(first, second);

  const different = buildWeakEtag({ a: 2, b: { x: true, y: "two" }, list: [] });
  assert.notEqual(first, different);
});

test("buildWeakEtag throws descriptive errors for circular or unsupported payloads", () => {
  const circular: Record<string, unknown> = { name: "loop" };
  circular.self = circular;

  assert.throws(() => buildWeakEtag(circular), /circular reference/i);
  assert.throws(() => buildWeakEtag(undefined), /undefined/i);
  assert.throws(() => buildWeakEtag({ id: BigInt(42) }), /BigInt/i);
  assert.throws(() => buildWeakEtag(new Map([["a", 1]])), /unsupported object type/i);
});

test("isEtagMatch handles weak/strong tags, comma-separated lists, wildcard, and malformed headers", () => {
  const current = 'W/"a1b2c3d4e5f60718"';

  assert.equal(isEtagMatch('W/"a1b2c3d4e5f60718"', current), true);
  assert.equal(isEtagMatch('"a1b2c3d4e5f60718"', current), true);
  assert.equal(isEtagMatch('"old1", W/"a1b2c3d4e5f60718", "old2"', current), true);
  assert.equal(isEtagMatch("  *  ", current), true);
  assert.equal(isEtagMatch('"old1", *', current), true);

  assert.equal(isEtagMatch(null, current), false);
  assert.equal(isEtagMatch("   ", current), false);
  assert.equal(isEtagMatch('"other"', current), false);
  assert.equal(isEtagMatch('"unclosed, W/bad, , ""', current), false);
});

test("toCompactFeedPost clamps description, summarizes photos, and strips sensitive fields", () => {
  const longDesc = "a".repeat(250);
  const compact = toCompactFeedPost({
    id: "p1",
    title: "PET",
    description: longDesc,
    photos: ["a.jpg", "b.jpg", "c.jpg"],
    pickupOtp: "4821",
    address: "House 12",
    nidPhotoUrl: "https://example.com/nid.jpg",
    passwordHash: "$2b$10$secret",
  });

  assert.equal(compact.id, "p1");
  assert.equal(compact.title, "PET");
  assert.equal(compact.description, `${"a".repeat(139)}…`);
  assert.equal([...compact.description].length, 140);
  assert.equal(compact.coverPhoto, "a.jpg");
  assert.equal(compact.photoCount, 3);

  assert.equal("photos" in compact, false);
  assert.equal("pickupOtp" in compact, false);
  assert.equal("address" in compact, false);
  assert.equal("nidPhotoUrl" in compact, false);
  assert.equal("passwordHash" in compact, false);
});

test("toCompactFeedPost handles empty photos/description and multi-byte Bengali/emoji boundaries", () => {
  const emptyPost = toCompactFeedPost({
    id: "p2",
    description: "",
    photos: [],
  });
  assert.equal(emptyPost.description, "");
  assert.equal(emptyPost.coverPhoto, null);
  assert.equal(emptyPost.photoCount, 0);

  // 138 Bengali chars + 2 surrogate-pair emojis (total 142 code points, > 140)
  const bengaliPrefix = "প্লাস্টিক বোতল ও কাগজ সংগ্রহের জন্য যোগাযোগ করুন। ".repeat(2);
  const padded = `${bengaliPrefix}${"♻️".repeat(60)}`;
  const compact = toCompactFeedPost({
    id: "p3",
    description: padded,
    photos: ["only.jpg"],
  });

  const codePoints = [...compact.description];
  assert.equal(codePoints.length, 140);
  assert.equal(codePoints[139], "…");
  // Re-encoding through UTF-8 must round-trip cleanly with no replacement characters
  assert.equal(
    Buffer.from(compact.description, "utf8").toString("utf8"),
    compact.description,
  );
  assert.equal(compact.description.includes("\uFFFD"), false);
});
