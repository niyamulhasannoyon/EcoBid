import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

const CATEGORY_ORDER = [
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
] as const;

export async function GET() {
  try {
    const rates = await prisma.marketRate.findMany();
    rates.sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
    );
    return successResponse({ rates });
  } catch (error) {
    console.error("Failed to fetch market rates:", getErrorMessage(error));
    return errorResponse(
      "MARKET_RATES_FAILED",
      "Unable to load current market rates.",
      500,
    );
  }
}
