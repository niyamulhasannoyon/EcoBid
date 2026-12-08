import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeStoredAssetKey,
  resolveStoredAssetAccess,
} from "../asset-access";

test("NID key: allows owning COLLECTOR with private no-store cache header", () => {
  const decision = resolveStoredAssetAccess({
    key: "nid/u1/card.jpg",
    user: { id: "u1", role: "COLLECTOR" },
    isOwner: true,
  });

  assert.deepEqual(decision, {
    allowed: true,
    status: 200,
    cacheControl: "private, no-store",
  });
});

test("NID key: rejects non-owning COLLECTOR and non-collector roles with 403", () => {
  assert.deepEqual(
    resolveStoredAssetAccess({
      key: "nid/u1/card.jpg",
      user: { id: "u2", role: "COLLECTOR" },
      isOwner: false,
    }),
    {
      allowed: false,
      status: 403,
      cacheControl: "private, no-store",
    },
  );

  assert.deepEqual(
    resolveStoredAssetAccess({
      key: "nid/u1/card.jpg",
      user: { id: "u1", role: "HOUSEHOLD" },
      isOwner: true,
    }),
    {
      allowed: false,
      status: 403,
      cacheControl: "private, no-store",
    },
  );
});

test("NID key: allows ADMIN regardless of ownership", () => {
  const decision = resolveStoredAssetAccess({
    key: "nid/u1/card.jpg",
    user: { id: "admin1", role: "ADMIN" },
    isOwner: false,
  });

  assert.deepEqual(decision, {
    allowed: true,
    status: 200,
    cacheControl: "private, no-store",
  });
});

test("NID key: rejects unauthenticated requests with 401 and private no-store", () => {
  const decision = resolveStoredAssetAccess({
    key: "nid/u1/card.jpg",
    user: null,
    isOwner: false,
  });

  assert.deepEqual(decision, {
    allowed: false,
    status: 401,
    cacheControl: "private, no-store",
  });
});

test("Public posts/ and avatars/ keys: allow unauthenticated and authenticated access with immutable cache", () => {
  assert.deepEqual(
    resolveStoredAssetAccess({
      key: "posts/u1/pet.jpg",
      user: null,
      isOwner: false,
    }),
    {
      allowed: true,
      status: 200,
      cacheControl: "public, max-age=31536000, immutable",
    },
  );

  assert.deepEqual(
    resolveStoredAssetAccess({
      key: "avatars/u2/avatar.webp",
      user: { id: "u1", role: "HOUSEHOLD" },
      isOwner: false,
    }),
    {
      allowed: true,
      status: 200,
      cacheControl: "public, max-age=31536000, immutable",
    },
  );
});

test("Traversal attacks, malformed keys, and unknown prefixes return 400", () => {
  const badKeys = [
    "posts/../nid/u1/card.jpg",
    "nid/./u1/card.jpg",
    "nid\\u1\\card.jpg",
    "/nid/u1/card.jpg",
    "nid/u1/card.jpg/",
    "nid//u1/card.jpg",
    "posts/%2e%2e/nid/u1/card.jpg",
    "posts/%2E%2E%2Fnid/u1/card.jpg",
    "nid/u1/card%5c.jpg",
    "unknown/u1/file.jpg",
    "nid",
    "",
  ];

  for (const key of badKeys) {
    assert.equal(normalizeStoredAssetKey(key), null, `expected null for ${key}`);
    assert.deepEqual(
      resolveStoredAssetAccess({
        key,
        user: { id: "admin1", role: "ADMIN" },
        isOwner: true,
      }),
      {
        allowed: false,
        status: 400,
        cacheControl: "private, no-store",
      },
      `expected 400 for ${key}`,
    );
  }

  // Segment-array traversal checks (as received from Next.js [...key] params)
  assert.equal(normalizeStoredAssetKey(["posts", "..", "nid", "u1", "card.jpg"]), null);
  assert.equal(normalizeStoredAssetKey(["posts", ".", "pet.jpg"]), null);
  assert.equal(normalizeStoredAssetKey(["posts", "", "pet.jpg"]), null);
  assert.equal(normalizeStoredAssetKey(["posts", "u1\\pet.jpg"]), null);
  assert.equal(normalizeStoredAssetKey(["secrets", "u1", "card.jpg"]), null);
  assert.equal(normalizeStoredAssetKey([]), null);
  assert.equal(normalizeStoredAssetKey(["nid", "u1", "card.jpg"]), "nid/u1/card.jpg");
});
