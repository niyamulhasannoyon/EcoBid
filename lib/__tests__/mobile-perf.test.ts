import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createSnapshotCache,
  optimizeImageUrl,
  resolveRuntimeActivity,
  type StorageAdapter,
} from "../mobile-perf";

function createMemoryStorage(options?: {
  throwOnGet?: boolean;
  throwOnSet?: boolean;
}): StorageAdapter & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key) {
      if (options?.throwOnGet) {
        throw new Error("IO_READ_ERROR");
      }
      return store.get(key) ?? null;
    },
    setItem(key, value) {
      if (options?.throwOnSet) {
        throw new Error("QUOTA_EXCEEDED");
      }
      store.set(key, value);
    },
    removeItem(key) {
      store.delete(key);
    },
    keys() {
      return Array.from(store.keys());
    },
  };
}

describe("optimizeImageUrl", () => {
  it("injects responsive transforms into bare Cloudinary upload URLs", () => {
    const input =
      "https://res.cloudinary.com/demo/image/upload/v1700000/revalue/posts/pet.jpg";
    const output = optimizeImageUrl(input, { width: 320 });
    assert.equal(
      output,
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,dpr_auto,w_320/v1700000/revalue/posts/pet.jpg",
    );
  });

  it("is idempotent when a transformation segment is already present", () => {
    const input =
      "https://res.cloudinary.com/demo/image/upload/f_auto,w_400/v1/a.jpg";
    assert.equal(optimizeImageUrl(input, { width: 320 }), input);
  });

  it("clamps width to [64, 1600]", () => {
    const base =
      "https://res.cloudinary.com/demo/image/upload/v1/revalue/item.jpg";
    assert.equal(
      optimizeImageUrl(base, { width: 12 }),
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,dpr_auto,w_64/v1/revalue/item.jpg",
    );
    assert.equal(
      optimizeImageUrl(base, { width: 4000 }),
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,dpr_auto,w_1600/v1/revalue/item.jpg",
    );
  });

  it("leaves local upload paths, S3, and other valid https URLs untouched", () => {
    assert.equal(
      optimizeImageUrl("/api/uploads/file/photo-123.jpg", { width: 320 }),
      "/api/uploads/file/photo-123.jpg",
    );
    assert.equal(
      optimizeImageUrl("https://ecobid-bucket.s3.ap-south-1.amazonaws.com/a.jpg", {
        width: 320,
      }),
      "https://ecobid-bucket.s3.ap-south-1.amazonaws.com/a.jpg",
    );
  });

  it("rejects unsafe schemes and protocol-relative attacks", () => {
    assert.equal(optimizeImageUrl("javascript:alert(1)"), null);
    assert.equal(
      optimizeImageUrl("data:text/html,<script>alert(1)</script>"),
      null,
    );
    assert.equal(optimizeImageUrl("vbscript:msgbox(1)"), null);
    assert.equal(optimizeImageUrl("//evil.example.com/steal.png"), null);
    assert.equal(optimizeImageUrl("/\\evil.example.com/steal.png"), null);
    assert.equal(optimizeImageUrl(""), null);
    assert.equal(optimizeImageUrl(null), null);
  });
});

describe("createSnapshotCache", () => {
  it("supports HIT and EXPIRED lifecycle", async () => {
    const storage = createMemoryStorage();
    const cache = createSnapshotCache({
      storage,
      schemaVersion: 1,
      ttlMs: 60_000,
    });

    const t0 = 1_700_000_000_000;
    const writeRes = await cache.write({
      key: "community:ALL",
      userId: "u1",
      data: { posts: [{ id: "p1", title: "PET Bottles" }] },
      nowMs: t0,
    });
    assert.equal(writeRes.written, true);

    const hit = await cache.read<{ posts: Array<{ id: string; title: string }> }>({
      key: "community:ALL",
      userId: "u1",
      nowMs: t0 + 30_000,
    });
    assert.deepEqual(hit, {
      status: "HIT",
      data: { posts: [{ id: "p1", title: "PET Bottles" }] },
      isStale: false,
    });

    const expired = await cache.read({
      key: "community:ALL",
      userId: "u1",
      nowMs: t0 + 60_001,
    });
    assert.deepEqual(expired, { status: "EXPIRED", data: null });
  });

  it("evicts corrupted JSON and schemaVersion mismatches safely", async () => {
    const storage = createMemoryStorage();
    const cacheV1 = createSnapshotCache({ storage, schemaVersion: 1 });
    await cacheV1.write({
      key: "feed",
      userId: "u1",
      data: { ok: true },
      nowMs: 1000,
    });

    const cacheV2 = createSnapshotCache({ storage, schemaVersion: 2 });
    const v2Miss = await cacheV2.read({ key: "feed", userId: "u1", nowMs: 1100 });
    assert.deepEqual(v2Miss, { status: "MISS", data: null });

    // Corrupt stored JSON directly
    const dataKey = Array.from(storage.store.keys()).find((k) =>
      k.includes(":v1:u1:feed"),
    );
    assert.ok(dataKey);
    storage.store.set(dataKey, "{corrupted-json");

    const corruptMiss = await cacheV1.read({
      key: "feed",
      userId: "u1",
      nowMs: 1100,
    });
    assert.deepEqual(corruptMiss, { status: "MISS", data: null });
    assert.equal(storage.store.has(dataKey), false);
  });

  it("handles storage IO/quota exceptions without throwing", async () => {
    const failingWriteStorage = createMemoryStorage({ throwOnSet: true });
    const writeCache = createSnapshotCache({ storage: failingWriteStorage });
    const writeRes = await writeCache.write({
      key: "feed",
      userId: "u1",
      data: { items: [1, 2] },
    });
    assert.deepEqual(writeRes, { written: false, reason: "STORAGE_ERROR" });

    const failingReadStorage = createMemoryStorage({ throwOnGet: true });
    const readCache = createSnapshotCache({ storage: failingReadStorage });
    const readRes = await readCache.read({ key: "feed", userId: "u1" });
    assert.deepEqual(readRes, { status: "MISS", data: null });
  });

  it("isolates users, strips sensitive fields, and wipes on clearUserSnapshots", async () => {
    const storage = createMemoryStorage();
    const cache = createSnapshotCache({ storage, schemaVersion: 1 });

    await cache.write({
      key: "feed",
      userId: "user-a",
      data: {
        title: "Cardboard",
        pickupOtp: "4921",
        authToken: "secret-jwt",
        nidUrl: "https://example.com/nid.jpg",
        phoneNumber: "+8801700000000",
        streetAddress: "House 12, Road 4",
      },
      nowMs: 5000,
    });

    await cache.write({
      key: "feed",
      userId: "user-b",
      data: { title: "User B Post" },
      nowMs: 5000,
    });

    const userARead = await cache.read<Record<string, unknown>>({
      key: "feed",
      userId: "user-a",
      nowMs: 5100,
    });
    assert.equal(userARead.status, "HIT");
    if (userARead.status === "HIT") {
      assert.equal(userARead.data.title, "Cardboard");
      assert.equal("pickupOtp" in userARead.data, false);
      assert.equal("authToken" in userARead.data, false);
      assert.equal("nidUrl" in userARead.data, false);
      assert.equal("phoneNumber" in userARead.data, false);
      assert.equal("streetAddress" in userARead.data, false);
    }

    // User B never receives User A's data
    const userBRead = await cache.read<{ title: string }>({
      key: "feed",
      userId: "user-b",
      nowMs: 5100,
    });
    assert.equal(userBRead.status, "HIT");
    if (userBRead.status === "HIT") {
      assert.equal(userBRead.data.title, "User B Post");
    }

    // Tampered envelope userId mismatch is rejected and evicted
    const userBKey = Array.from(storage.store.keys()).find((k) =>
      k.includes(":v1:user-b:feed"),
    );
    assert.ok(userBKey);
    const userAKey = Array.from(storage.store.keys()).find((k) =>
      k.includes(":v1:user-a:feed"),
    );
    assert.ok(userAKey);
    storage.store.set(userBKey, storage.store.get(userAKey)!);
    const tamperedRead = await cache.read({
      key: "feed",
      userId: "user-b",
      nowMs: 5100,
    });
    assert.deepEqual(tamperedRead, { status: "MISS", data: null });

    await cache.clearUserSnapshots("user-a");
    const afterClear = await cache.read({
      key: "feed",
      userId: "user-a",
      nowMs: 5100,
    });
    assert.deepEqual(afterClear, { status: "MISS", data: null });
  });

  it("refuses payloads exceeding maxBytes", async () => {
    const storage = createMemoryStorage();
    const cache = createSnapshotCache({ storage, maxBytes: 1024 });

    const oversized = { blob: "x".repeat(2000) };
    const res = await cache.write({
      key: "feed",
      userId: "u1",
      data: oversized,
    });

    assert.equal(res.written, false);
    if (!res.written) {
      assert.equal(res.reason, "PAYLOAD_TOO_LARGE");
    }
    assert.equal(storage.store.size, 0);
  });
});

describe("resolveRuntimeActivity", () => {
  it("resolves active, paused, and hidden states consistently", () => {
    assert.deepEqual(
      resolveRuntimeActivity({ isAppActive: true, isDocumentHidden: false }),
      {
        isActive: true,
        shouldPauseAnimations: false,
        shouldPauseRealtime: false,
      },
    );
    assert.deepEqual(
      resolveRuntimeActivity({ isAppActive: false, isDocumentHidden: false }),
      {
        isActive: false,
        shouldPauseAnimations: true,
        shouldPauseRealtime: true,
      },
    );
    assert.deepEqual(
      resolveRuntimeActivity({ isAppActive: true, isDocumentHidden: true }),
      {
        isActive: false,
        shouldPauseAnimations: true,
        shouldPauseRealtime: true,
      },
    );
    assert.deepEqual(
      resolveRuntimeActivity({ isAppActive: false, isDocumentHidden: true }),
      {
        isActive: false,
        shouldPauseAnimations: true,
        shouldPauseRealtime: true,
      },
    );
  });
});
