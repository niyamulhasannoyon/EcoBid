import { createHash } from "node:crypto";

const MAX_COMPACT_DESCRIPTION_CHARS = 140;

const SENSITIVE_POST_KEYS = new Set([
  "pickupOtp",
  "address",
  "nidPhotoUrl",
  "passwordHash",
]);

function canonicalize(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null) return null;

  const valueType = typeof value;
  if (
    valueType === "string" ||
    valueType === "number" ||
    valueType === "boolean"
  ) {
    if (valueType === "number" && !Number.isFinite(value as number)) {
      throw new Error("buildWeakEtag: non-finite number in payload");
    }
    return value;
  }

  if (valueType === "undefined") {
    throw new Error("buildWeakEtag: cannot compute ETag for undefined payload");
  }

  if (valueType === "bigint") {
    throw new Error("buildWeakEtag: unsupported BigInt value in payload");
  }

  if (valueType === "function" || valueType === "symbol") {
    throw new Error(`buildWeakEtag: unsupported ${valueType} value in payload`);
  }

  // value is an object
  const obj = value as object;
  if (seen.has(obj)) {
    throw new Error("buildWeakEtag: circular reference detected in payload");
  }

  if (obj instanceof Date) {
    if (Number.isNaN(obj.getTime())) {
      throw new Error("buildWeakEtag: invalid Date in payload");
    }
    return obj.toISOString();
  }

  if (Array.isArray(obj)) {
    seen.add(obj);
    try {
      return obj.map((item) =>
        item === undefined ? null : canonicalize(item, seen),
      );
    } finally {
      seen.delete(obj);
    }
  }

  const proto = Object.getPrototypeOf(obj);
  if (proto !== Object.prototype && proto !== null) {
    const withToJson = obj as { toJSON?: () => unknown };
    if (typeof withToJson.toJSON === "function") {
      seen.add(obj);
      try {
        return canonicalize(withToJson.toJSON(), seen);
      } finally {
        seen.delete(obj);
      }
    }
    const typeName =
      (obj as { constructor?: { name?: string } }).constructor?.name ??
      "Unknown";
    throw new Error(
      `buildWeakEtag: unsupported object type "${typeName}" in payload`,
    );
  }

  seen.add(obj);
  try {
    const record = obj as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const prop = record[key];
      if (prop !== undefined) {
        sorted[key] = canonicalize(prop, seen);
      }
    }
    return sorted;
  } finally {
    seen.delete(obj);
  }
}

/**
 * Computes a deterministic weak ETag (`W/"<16-hex>"`) from a JSON-serializable payload.
 * Throws a descriptive Error for circular references or unsupported types.
 */
export function buildWeakEtag(payload: unknown): string {
  const canonical = canonicalize(payload, new WeakSet<object>());
  const serialized = JSON.stringify(canonical);
  if (typeof serialized !== "string") {
    throw new Error("buildWeakEtag: payload could not be serialized");
  }
  const hex = createHash("sha256")
    .update(serialized, "utf8")
    .digest("hex")
    .slice(0, 16);
  return `W/"${hex}"`;
}

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith("W/") ? trimmed.slice(2).trim() : trimmed;
}

function isQuotedOpaqueTag(tag: string): boolean {
  return tag.length >= 2 && tag.startsWith('"') && tag.endsWith('"');
}

/**
 * Evaluates an HTTP `If-None-Match` header against the current ETag
 * using RFC 9110 weak comparison, supporting `*` and comma-separated tag lists.
 */
export function isEtagMatch(
  ifNoneMatchHeader: string | null,
  currentEtag: string,
): boolean {
  if (!ifNoneMatchHeader || !currentEtag) return false;

  const trimmedHeader = ifNoneMatchHeader.trim();
  if (!trimmedHeader) return false;
  if (trimmedHeader === "*") return true;

  const normalizedCurrent = stripWeakPrefix(currentEtag);
  if (!isQuotedOpaqueTag(normalizedCurrent)) return false;

  const candidates = trimmedHeader.split(",");
  for (const rawCandidate of candidates) {
    const candidate = rawCandidate.trim();
    if (!candidate) continue;
    if (candidate === "*") return true;

    const normalizedCandidate = stripWeakPrefix(candidate);
    if (
      isQuotedOpaqueTag(normalizedCandidate) &&
      normalizedCandidate === normalizedCurrent
    ) {
      return true;
    }
  }

  return false;
}

function clampDescription(
  raw: string | null | undefined,
  maxChars = MAX_COMPACT_DESCRIPTION_CHARS,
): string {
  const text = raw ?? "";
  const codePoints = [...text];
  if (codePoints.length <= maxChars) return text;
  return `${codePoints.slice(0, maxChars - 1).join("")}…`;
}

export type CompactableFeedPostInput = {
  description?: string | null;
  photos?: readonly string[] | null;
  pickupOtp?: unknown;
  address?: unknown;
  nidPhotoUrl?: unknown;
  passwordHash?: unknown;
};

export type CompactFeedPost<T extends CompactableFeedPostInput> = Omit<
  T,
  "description" | "photos" | "pickupOtp" | "address" | "nidPhotoUrl" | "passwordHash"
> & {
  description: string;
  coverPhoto: string | null;
  photoCount: number;
};

/**
 * Shrinks a feed post for `?view=compact` by clamping `description` to 140 code points,
 * replacing `photos` with `coverPhoto` + `photoCount`, and stripping sensitive fields.
 */
export function toCompactFeedPost<T extends CompactableFeedPostInput>(
  post: T,
): CompactFeedPost<T> {
  const photos = Array.isArray(post.photos) ? post.photos : [];
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(post)) {
    if (key === "photos" || key === "description" || SENSITIVE_POST_KEYS.has(key)) {
      continue;
    }
    result[key] = value;
  }

  result.description = clampDescription(post.description);
  result.coverPhoto = photos[0] ?? null;
  result.photoCount = photos.length;

  return result as CompactFeedPost<T>;
}
