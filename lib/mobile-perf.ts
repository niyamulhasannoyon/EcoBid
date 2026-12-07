export interface OptimizeImageUrlOptions {
  width?: number;
  quality?: number | "auto";
}

export interface RuntimeActivityInput {
  isAppActive: boolean;
  isDocumentHidden: boolean;
}

export interface RuntimeActivityState {
  isActive: boolean;
  shouldPauseAnimations: boolean;
  shouldPauseRealtime: boolean;
}

export interface StorageAdapter {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
  removeItem(key: string): Promise<void> | void;
  keys?(): Promise<string[]> | string[];
}

export interface SnapshotCacheOptions {
  storage: StorageAdapter;
  schemaVersion?: number;
  ttlMs?: number;
  maxBytes?: number;
  namespace?: string;
}

export interface SnapshotReadParams {
  key: string;
  userId: string;
  nowMs?: number;
}

export interface SnapshotWriteParams<T> {
  key: string;
  userId: string;
  data: T;
  nowMs?: number;
}

export type SnapshotReadResult<T> =
  | { status: "HIT"; data: T; isStale: false }
  | { status: "EXPIRED"; data: null }
  | { status: "MISS"; data: null };

export type SnapshotWriteResult =
  | { written: true; byteLength: number }
  | { written: false; reason: "PAYLOAD_TOO_LARGE" | "INVALID_INPUT" | "STORAGE_ERROR"; byteLength?: number; maxBytes?: number };

export interface SnapshotCache {
  read<T>(params: SnapshotReadParams): Promise<SnapshotReadResult<T>>;
  write<T>(params: SnapshotWriteParams<T>): Promise<SnapshotWriteResult>;
  clearUserSnapshots(userId: string): Promise<void>;
}

const DEFAULT_IMAGE_WIDTH = 400;
const MIN_IMAGE_WIDTH = 64;
const MAX_IMAGE_WIDTH = 1600;

const DEFAULT_SCHEMA_VERSION = 1;
const DEFAULT_TTL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_BYTES = 150_000;
const DEFAULT_NAMESPACE = "ecobid:snap";

const SENSITIVE_FIELD_KEYS = new Set([
  "authtoken",
  "token",
  "accesstoken",
  "refreshtoken",
  "sessiontoken",
  "pickupotp",
  "otp",
  "nidurl",
  "nidnumber",
  "nidfronturl",
  "nidbackurl",
  "phone",
  "phonenumber",
  "streetaddress",
  "exactaddress",
  "address",
  "password",
  "passwordhash",
]);

const CLOUDINARY_TRANSFORM_TOKEN_RE =
  /^(?:f|q|w|h|c|dpr|g|e|l|u|b|r|a|t|ar|fl|bo|co|cs|dl|dn|du|eo|if|ki|o|p|pg|so|sp|vs|x|y|z|zoom)_[a-zA-Z0-9.:_-]+$/;

const CLOUDINARY_VERSION_RE = /^v\d+$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

function clampImageWidth(width: number | undefined): number {
  if (typeof width !== "number" || !Number.isFinite(width)) {
    return DEFAULT_IMAGE_WIDTH;
  }
  return Math.min(MAX_IMAGE_WIDTH, Math.max(MIN_IMAGE_WIDTH, Math.round(width)));
}

function formatQualityToken(quality: number | "auto" | undefined): string {
  if (quality === undefined || quality === "auto") {
    return "q_auto";
  }
  if (typeof quality !== "number" || !Number.isFinite(quality)) {
    return "q_auto";
  }
  const clamped = Math.min(100, Math.max(1, Math.round(quality)));
  return `q_${clamped}`;
}

function isCloudinaryTransformSegment(segment: string): boolean {
  if (!segment || CLOUDINARY_VERSION_RE.test(segment)) {
    return false;
  }
  const parts = segment.split(",");
  return parts.length > 0 && parts.every((part) => CLOUDINARY_TRANSFORM_TOKEN_RE.test(part));
}

/**
 * Validates image URLs and injects responsive Cloudinary transforms when absent.
 * Returns null for unsafe schemes (javascript:, data:text/html, vbscript:, //).
 */
export function optimizeImageUrl(
  rawUrl: string | null | undefined,
  options: OptimizeImageUrlOptions = {},
): string | null {
  if (typeof rawUrl !== "string") {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }

  // Reject protocol-relative URLs (//evil.com, /\evil.com, \\evil.com)
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\") || trimmed.startsWith("\\\\")) {
    return null;
  }

  // Allow safe app-relative paths like /api/uploads/file/...
  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol === "data:") {
    return SAFE_DATA_IMAGE_RE.test(trimmed) ? trimmed : null;
  }

  if (protocol !== "https:" && protocol !== "http:") {
    return null;
  }

  if (protocol === "https:" && parsed.hostname.toLowerCase() === "res.cloudinary.com") {
    const marker = "/image/upload/";
    const markerIndex = parsed.pathname.indexOf(marker);
    if (markerIndex !== -1) {
      const prefix = parsed.pathname.slice(0, markerIndex + marker.length);
      const rest = parsed.pathname.slice(markerIndex + marker.length);
      if (!rest) {
        return trimmed;
      }

      const firstSegment = rest.split("/")[0] ?? "";
      if (isCloudinaryTransformSegment(firstSegment)) {
        return trimmed;
      }

      const width = clampImageWidth(options.width);
      const qualityToken = formatQualityToken(options.quality);
      const transform = `f_auto,${qualityToken},c_limit,dpr_auto,w_${width}`;
      parsed.pathname = `${prefix}${transform}/${rest}`;
      return parsed.toString();
    }
  }

  return trimmed;
}

function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(value).length;
  }
  return Buffer.byteLength(value, "utf8");
}

/**
 * Recursively strips sensitive fields so cold-start snapshots never persist secrets or PII.
 */
export function sanitizeSnapshotData<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeSnapshotData(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_FIELD_KEYS.has(key.toLowerCase())) {
        continue;
      }
      if (entry !== undefined) {
        result[key] = sanitizeSnapshotData(entry);
      }
    }
    return result as T;
  }
  return value;
}

interface SnapshotEnvelope<T> {
  schemaVersion: number;
  userId: string;
  savedAtMs: number;
  expiresAtMs: number;
  data: T;
}

export function createSnapshotCache(options: SnapshotCacheOptions): SnapshotCache {
  const storage = options.storage;
  const schemaVersion = options.schemaVersion ?? DEFAULT_SCHEMA_VERSION;
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const namespace = options.namespace ?? DEFAULT_NAMESPACE;

  const userPrefix = (userId: string) =>
    `${namespace}:v${schemaVersion}:${encodeURIComponent(userId)}:`;
  const makeScopedKey = (userId: string, key: string) =>
    `${userPrefix(userId)}${encodeURIComponent(key)}`;
  const makeUserIndexKey = (userId: string) =>
    `${namespace}:idx:v${schemaVersion}:${encodeURIComponent(userId)}`;

  async function safeRemove(scopedKey: string): Promise<void> {
    try {
      await storage.removeItem(scopedKey);
    } catch {
      // Ignore storage cleanup errors
    }
  }

  async function trackUserKey(userId: string, scopedKey: string): Promise<void> {
    try {
      const idxKey = makeUserIndexKey(userId);
      const raw = await storage.getItem(idxKey);
      let existing: string[] = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            existing = parsed.filter((k): k is string => typeof k === "string");
          }
        } catch {
          existing = [];
        }
      }
      if (!existing.includes(scopedKey)) {
        existing.push(scopedKey);
        await storage.setItem(idxKey, JSON.stringify(existing));
      }
    } catch {
      // Ignore index write errors
    }
  }

  return {
    async read<T>({ key, userId, nowMs = Date.now() }: SnapshotReadParams): Promise<SnapshotReadResult<T>> {
      if (!key || !userId) {
        return { status: "MISS", data: null };
      }

      const scopedKey = makeScopedKey(userId, key);
      let raw: string | null = null;
      try {
        raw = await storage.getItem(scopedKey);
      } catch {
        await safeRemove(scopedKey);
        return { status: "MISS", data: null };
      }

      if (!raw) {
        return { status: "MISS", data: null };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        await safeRemove(scopedKey);
        return { status: "MISS", data: null };
      }

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        await safeRemove(scopedKey);
        return { status: "MISS", data: null };
      }

      const envelope = parsed as Partial<SnapshotEnvelope<T>>;
      if (
        envelope.schemaVersion !== schemaVersion ||
        envelope.userId !== userId ||
        typeof envelope.expiresAtMs !== "number" ||
        !Number.isFinite(envelope.expiresAtMs) ||
        !("data" in envelope)
      ) {
        await safeRemove(scopedKey);
        return { status: "MISS", data: null };
      }

      if (nowMs > envelope.expiresAtMs) {
        return { status: "EXPIRED", data: null };
      }

      return {
        status: "HIT",
        data: envelope.data as T,
        isStale: false,
      };
    },

    async write<T>({ key, userId, data, nowMs = Date.now() }: SnapshotWriteParams<T>): Promise<SnapshotWriteResult> {
      if (!key || !userId) {
        return { written: false, reason: "INVALID_INPUT" };
      }

      const sanitized = sanitizeSnapshotData(data);
      const envelope: SnapshotEnvelope<T> = {
        schemaVersion,
        userId,
        savedAtMs: nowMs,
        expiresAtMs: nowMs + ttlMs,
        data: sanitized,
      };

      let serialized: string;
      try {
        serialized = JSON.stringify(envelope);
      } catch {
        return { written: false, reason: "INVALID_INPUT" };
      }

      const byteLength = utf8ByteLength(serialized);
      if (byteLength > maxBytes) {
        return {
          written: false,
          reason: "PAYLOAD_TOO_LARGE",
          byteLength,
          maxBytes,
        };
      }

      const scopedKey = makeScopedKey(userId, key);
      try {
        await storage.setItem(scopedKey, serialized);
        await trackUserKey(userId, scopedKey);
        return { written: true, byteLength };
      } catch {
        return { written: false, reason: "STORAGE_ERROR" };
      }
    },

    async clearUserSnapshots(userId: string): Promise<void> {
      if (!userId) return;

      const prefix = userPrefix(userId);
      const idxKey = makeUserIndexKey(userId);
      const keysToRemove = new Set<string>([idxKey]);

      try {
        const rawIdx = await storage.getItem(idxKey);
        if (rawIdx) {
          const parsed = JSON.parse(rawIdx);
          if (Array.isArray(parsed)) {
            for (const entry of parsed) {
              if (typeof entry === "string") {
                keysToRemove.add(entry);
              }
            }
          }
        }
      } catch {
        // Ignore corrupt index
      }

      if (typeof storage.keys === "function") {
        try {
          const allKeys = await storage.keys();
          for (const k of allKeys) {
            if (k.startsWith(prefix) || k === idxKey) {
              keysToRemove.add(k);
            }
          }
        } catch {
          // Ignore storage.keys() failures
        }
      }

      for (const k of keysToRemove) {
        await safeRemove(k);
      }
    },
  };
}

/**
 * Resolves combined foreground/background state for Capacitor + Web visibility.
 */
export function resolveRuntimeActivity(
  input: RuntimeActivityInput,
): RuntimeActivityState {
  const isActive = Boolean(input.isAppActive) && !Boolean(input.isDocumentHidden);
  return {
    isActive,
    shouldPauseAnimations: !isActive,
    shouldPauseRealtime: !isActive,
  };
}
