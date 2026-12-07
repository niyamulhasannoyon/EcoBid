import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";
import { adminMarketRateSchema } from "@/lib/validations/marketplace";

export async function PATCH(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = adminMarketRateSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const computedFixed =
      parsed.data.fixedRateBdt ??
      Math.round((parsed.data.minPriceBdt + parsed.data.maxPriceBdt) / 2);

    const rate = await prisma.marketRate.upsert({
      where: { category: parsed.data.category },
      update: {
        minPriceBdt: parsed.data.minPriceBdt,
        maxPriceBdt: parsed.data.maxPriceBdt,
        fixedRateBdt: computedFixed,
      },
      create: {
        category: parsed.data.category,
        minPriceBdt: parsed.data.minPriceBdt,
        maxPriceBdt: parsed.data.maxPriceBdt,
        fixedRateBdt: computedFixed,
        unit: "kg",
      },
    });

    return successResponse({ rate });
  } catch (error) {
    console.error("Failed to update market rate:", getErrorMessage(error));
    return errorResponse("RATE_UPDATE_FAILED", "Unable to update market rate.", 500);
  }
}
