import { NextRequest, NextResponse } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { buildWeakEtag, isEtagMatch } from "@/lib/payload-opt";

const CATEGORY_ORDER = [
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
] as const;

const MARKET_RATES_CACHE_CONTROL =
  "public, max-age=60, s-maxage=300, stale-while-revalidate=600";

export async function GET(request: NextRequest) {
  try {
    const rates = await prisma.marketRate.findMany();
    rates.sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
    );

    const payload = { rates };
    const etag = buildWeakEtag(payload);

    if (isEtagMatch(request.headers.get("if-none-match"), etag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": MARKET_RATES_CACHE_CONTROL,
        },
      });
    }

    const response = successResponse(payload);
    response.headers.set("ETag", etag);
    response.headers.set("Cache-Control", MARKET_RATES_CACHE_CONTROL);
    return response;
  } catch (error) {
    console.error("Failed to fetch market rates:", getErrorMessage(error));
    return errorResponse(
      "MARKET_RATES_FAILED",
      "Unable to load current market rates.",
      500,
    );
  }
}
