import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";

export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

const MIME_TO_EXT: Record<AllowedImageMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Validates image binary content using file magic bytes rather than trusting
 * client-supplied MIME types or extensions.
 */
export function detectImageMimeType(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl?: string;
}

function getS3Config(): S3Config | null {
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();

  if (!bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    bucket,
    region: process.env.S3_REGION?.trim() || "auto",
    endpoint: process.env.S3_ENDPOINT?.trim() || undefined,
    accessKeyId,
    secretAccessKey,
    publicUrl: process.env.S3_PUBLIC_URL?.trim() || undefined,
  };
}

let cachedS3Client: S3Client | null = null;
let cachedS3Key = "";

function getS3Client(config: S3Config): S3Client {
  const cacheKey = `${config.bucket}|${config.region}|${config.endpoint ?? ""}|${config.accessKeyId}`;
  if (!cachedS3Client || cachedS3Key !== cacheKey) {
    cachedS3Client = new S3Client({
      region: config.region,
      ...(config.endpoint
        ? {
            endpoint: config.endpoint,
            forcePathStyle: true,
          }
        : {}),
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    cachedS3Key = cacheKey;
  }
  return cachedS3Client;
}

async function storeInDatabase(params: {
  key: string;
  body: Buffer;
  contentType: AllowedImageMime;
}): Promise<string> {
  const normalizedKey = params.key.split(path.sep).join("/");
  await prisma.storedAsset.upsert({
    where: { key: normalizedKey },
    create: {
      key: normalizedKey,
      contentType: params.contentType,
      data: Uint8Array.from(params.body),
    },
    update: {
      contentType: params.contentType,
      data: Uint8Array.from(params.body),
    },
  });
  return `/api/uploads/file/${normalizedKey}`;
}

async function storeObject(params: {
  key: string;
  body: Buffer;
  contentType: AllowedImageMime;
}): Promise<string> {
  const s3Config = getS3Config();
  if (s3Config) {
    const client = getS3Client(s3Config);
    await client.send(
      new PutObjectCommand({
        Bucket: s3Config.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    if (s3Config.publicUrl) {
      return `${s3Config.publicUrl.replace(/\/$/, "")}/${params.key}`;
    }
    if (s3Config.endpoint) {
      return `${s3Config.endpoint.replace(/\/$/, "")}/${s3Config.bucket}/${params.key}`;
    }
    return `https://${s3Config.bucket}.s3.${s3Config.region}.amazonaws.com/${params.key}`;
  }

  // Serverless / production environments (e.g. Vercel) have a read-only filesystem;
  // persist compressed images in PostgreSQL when S3 is not configured.
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    return storeInDatabase(params);
  }

  // Local development fallback under /public/uploads
  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const resolvedPath = path.resolve(uploadsRoot, params.key);
  if (!resolvedPath.startsWith(`${uploadsRoot}${path.sep}`)) {
    throw new Error("Invalid upload path");
  }

  try {
    await mkdir(path.dirname(resolvedPath), { recursive: true });
    await writeFile(resolvedPath, params.body);
    return `/uploads/${params.key.split(path.sep).join("/")}`;
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      return storeInDatabase(params);
    }
    throw error;
  }
}

export async function uploadImageAsset(params: {
  bytes: Uint8Array;
  mimeType: AllowedImageMime;
  folder: "posts" | "nid" | "avatars";
  userId: string;
  thumbBytes?: Uint8Array | null;
  thumbMimeType?: AllowedImageMime | null;
}): Promise<{ url: string; thumbUrl: string }> {
  const ext = MIME_TO_EXT[params.mimeType];
  const id = randomUUID();
  const safeUserId = params.userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const mainKey = `${params.folder}/${safeUserId}/${id}.${ext}`;

  const url = await storeObject({
    key: mainKey,
    body: Buffer.from(params.bytes),
    contentType: params.mimeType,
  });

  if (params.thumbBytes && params.thumbMimeType) {
    const thumbExt = MIME_TO_EXT[params.thumbMimeType];
    const thumbKey = `${params.folder}/${safeUserId}/${id}-thumb.${thumbExt}`;
    const thumbUrl = await storeObject({
      key: thumbKey,
      body: Buffer.from(params.thumbBytes),
      contentType: params.thumbMimeType,
    });
    return { url, thumbUrl };
  }

  return { url, thumbUrl: url };
}
