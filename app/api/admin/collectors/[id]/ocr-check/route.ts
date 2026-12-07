import { NextRequest } from "next/server";
import {
  AiParseError,
  AiUnavailableError,
  generateStructuredJsonFromImage,
  InvalidImageSourceError,
  isAiConfigured,
  resolveStoredImageBytes,
} from "@/lib/ai";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { authenticateRequest } from "@/lib/server-auth";
import { nidOcrAiOutputSchema } from "@/lib/validations/ai";

function tokenizeName(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function checkNameMatch(
  submittedName: string,
  extractedNameEn: string | null,
): boolean {
  if (!extractedNameEn) return false;
  const submittedTokens = tokenizeName(submittedName);
  const extractedTokens = tokenizeName(extractedNameEn);
  if (submittedTokens.length === 0 || extractedTokens.length === 0) {
    return false;
  }

  const extractedSet = new Set(extractedTokens);
  let matches = 0;
  for (const token of submittedTokens) {
    if (extractedSet.has(token)) {
      matches += 1;
    }
  }

  const minCount = Math.min(submittedTokens.length, extractedTokens.length);
  if (minCount === 1) {
    return matches === 1;
  }
  return matches >= 2 || matches / minCount >= 0.5;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  const rl = await checkRateLimit({
    key: `ai:nid-ocr:${auth.user.id}`,
    limit: 30,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "NID verification rate limit reached. Please wait a few minutes.",
    );
  }

  const { id } = await context.params;
  const collector = await prisma.collectorProfile.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      nidNumber: true,
      nidPhotoUrl: true,
      user: {
        select: {
          fullName: true,
        },
      },
    },
  });

  if (!collector) {
    return errorResponse("NOT_FOUND", "Collector profile not found.", 404);
  }

  if (!collector.nidPhotoUrl) {
    return errorResponse(
      "NO_NID_PHOTO",
      "This collector has not uploaded an NID photo.",
      400,
    );
  }

  if (!isAiConfigured()) {
    return errorResponse(
      "AI_UNAVAILABLE",
      "AI NID verification is currently unavailable.",
      503,
    );
  }

  let resolvedImage: Awaited<ReturnType<typeof resolveStoredImageBytes>>;
  try {
    resolvedImage = await resolveStoredImageBytes(collector.nidPhotoUrl);
  } catch (error) {
    if (error instanceof InvalidImageSourceError) {
      return errorResponse("INVALID_IMAGE_SOURCE", error.message, 400);
    }
    return errorResponse(
      "INVALID_IMAGE_SOURCE",
      "Unable to load the stored NID photo.",
      400,
    );
  }

  try {
    const prompt = [
      "You are a Bangladesh National ID (Smart NID or Paper NID) document verification assistant for an admin reviewer.",
      "Inspect the image carefully and extract visible fields without guessing unreadable characters.",
      "Return a single JSON object with these exact keys:",
      '{ "isBangladeshNid": boolean, "imageQuality": "CLEAR" | "BLURRY" | "CROPPED" | "UNREADABLE", "extractedNameEn": string | null, "extractedNameBn": string | null, "extractedNidDigits": string | null, "warnings": string[], "summary": string }',
      "",
      "Field rules:",
      "- isBangladeshNid: true only if this appears to be a Bangladesh National ID card (Smart NID or older laminated Paper NID).",
      "- imageQuality: CLEAR, BLURRY, CROPPED, or UNREADABLE.",
      "- extractedNameEn: English full name printed on the card, or null if not readable.",
      "- extractedNameBn: Bengali name printed on the card, or null if not readable.",
      "- extractedNidDigits: NID number digits only (no spaces or hyphens), or null if not readable.",
      "- warnings: concise list of visual issues (e.g. glare over photo/text, possible screen recapture, cropped edges, obscured face, blurred digits).",
      "- summary: 1 crisp factual sentence for the admin reviewer.",
    ].join("\n");

    const aiResult = await generateStructuredJsonFromImage({
      prompt,
      imageBytes: resolvedImage.bytes,
      mimeType: resolvedImage.mimeType,
      zodSchema: nidOcrAiOutputSchema,
      temperature: 0.1,
    });

    const normalizedExtractedDigits = aiResult.extractedNidDigits
      ? aiResult.extractedNidDigits.replace(/\D/g, "") || null
      : null;
    const submittedNidDigits = collector.nidNumber.replace(/\D/g, "");

    const nidNumberMatch = Boolean(
      normalizedExtractedDigits &&
        submittedNidDigits &&
        normalizedExtractedDigits === submittedNidDigits,
    );
    const nameMatch = checkNameMatch(
      collector.user.fullName,
      aiResult.extractedNameEn,
    );

    let recommendation: "LIKELY_MATCH" | "REVIEW_CAREFULLY" | "MISMATCH";
    if (
      !aiResult.isBangladeshNid ||
      aiResult.imageQuality === "UNREADABLE" ||
      (normalizedExtractedDigits !== null && !nidNumberMatch)
    ) {
      recommendation = "MISMATCH";
    } else if (
      nidNumberMatch &&
      nameMatch &&
      aiResult.imageQuality === "CLEAR" &&
      aiResult.warnings.length === 0
    ) {
      recommendation = "LIKELY_MATCH";
    } else {
      recommendation = "REVIEW_CAREFULLY";
    }

    await prisma.adminAuditLog.create({
      data: {
        adminId: auth.user.id,
        action: "ADMIN_NID_OCR_CHECK",
        targetType: "COLLECTOR",
        targetId: id,
        meta: {
          userId: collector.userId,
          isBangladeshNid: aiResult.isBangladeshNid,
          imageQuality: aiResult.imageQuality,
          nidNumberMatch,
          nameMatch,
          recommendation,
          warningCount: aiResult.warnings.length,
        },
      },
    });

    return successResponse({
      ...aiResult,
      extractedNidDigits: normalizedExtractedDigits,
      nidNumberMatch,
      nameMatch,
      recommendation,
    });
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return errorResponse(
        "AI_UNAVAILABLE",
        "AI NID verification is temporarily unavailable.",
        503,
      );
    }
    if (error instanceof AiParseError) {
      return errorResponse(
        "AI_PARSE_FAILED",
        "Could not parse NID verification output.",
        502,
      );
    }
    console.error("Admin NID OCR error:", getErrorMessage(error));
    return errorResponse(
      "AI_UNAVAILABLE",
      "AI NID verification is temporarily unavailable.",
      503,
    );
  }
}
