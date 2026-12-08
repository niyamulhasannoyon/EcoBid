import type { UserRole } from "@/types/auth";

export type StoredAssetPrefix = "nid" | "posts" | "avatars";

export interface StoredAssetUser {
  id: string;
  role: UserRole | string;
}

export interface StoredAssetAccessInput {
  key: string;
  user: StoredAssetUser | null | undefined;
  isOwner?: boolean;
}

export interface StoredAssetAccessDecision {
  allowed: boolean;
  status: 200 | 400 | 401 | 403;
  cacheControl: "private, no-store" | "public, max-age=31536000, immutable";
}

const ALLOWED_PREFIXES = new Set<StoredAssetPrefix>(["nid", "posts", "avatars"]);
const PRIVATE_CACHE_CONTROL = "private, no-store" as const;
const PUBLIC_CACHE_CONTROL = "public, max-age=31536000, immutable" as const;
const ENCODED_TRAVERSAL_PATTERN = /%2e|%2f|%5c/i;

function isSafeSegment(segment: string): boolean {
  if (!segment || segment === "." || segment === "..") {
    return false;
  }
  if (
    segment.includes("/") ||
    segment.includes("\\") ||
    segment.includes("\0") ||
    ENCODED_TRAVERSAL_PATTERN.test(segment)
  ) {
    return false;
  }
  try {
    const decoded = decodeURIComponent(segment);
    if (
      !decoded ||
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      decoded.includes("\0")
    ) {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

/**
 * Normalizes and validates a stored asset key or path segments.
 * Returns null for path traversal, malformed segments, or unknown prefixes.
 */
export function normalizeStoredAssetKey(
  input: string | readonly string[],
): string | null {
  let segments: string[];

  if (Array.isArray(input)) {
    if (input.length === 0) return null;
    segments = [...input];
  } else if (typeof input === "string") {
    if (
      !input ||
      input.startsWith("/") ||
      input.endsWith("/") ||
      input.includes("\\") ||
      input.includes("\0") ||
      ENCODED_TRAVERSAL_PATTERN.test(input)
    ) {
      return null;
    }
    segments = input.split("/");
  } else {
    return null;
  }

  if (segments.length < 2) {
    return null;
  }

  for (const segment of segments) {
    if (!isSafeSegment(segment)) {
      return null;
    }
  }

  const [prefix] = segments;
  if (!ALLOWED_PREFIXES.has(prefix as StoredAssetPrefix)) {
    return null;
  }

  return segments.join("/");
}

/**
 * Pure access-control policy for stored assets.
 * - `nid/` keys are private: allowed only for ADMIN or the owning COLLECTOR.
 * - `posts/` and `avatars/` keys are public and immutably cacheable.
 * - Malformed or traversal keys are rejected with 400.
 */
export function resolveStoredAssetAccess(
  input: StoredAssetAccessInput,
): StoredAssetAccessDecision {
  const normalizedKey = normalizeStoredAssetKey(input.key);
  if (!normalizedKey) {
    return {
      allowed: false,
      status: 400,
      cacheControl: PRIVATE_CACHE_CONTROL,
    };
  }

  if (normalizedKey.startsWith("nid/")) {
    if (!input.user) {
      return {
        allowed: false,
        status: 401,
        cacheControl: PRIVATE_CACHE_CONTROL,
      };
    }

    const isAdmin = input.user.role === "ADMIN";
    const isOwningCollector =
      input.user.role === "COLLECTOR" && Boolean(input.isOwner);

    if (isAdmin || isOwningCollector) {
      return {
        allowed: true,
        status: 200,
        cacheControl: PRIVATE_CACHE_CONTROL,
      };
    }

    return {
      allowed: false,
      status: 403,
      cacheControl: PRIVATE_CACHE_CONTROL,
    };
  }

  return {
    allowed: true,
    status: 200,
    cacheControl: PUBLIC_CACHE_CONTROL,
  };
}
