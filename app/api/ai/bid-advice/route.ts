import { NextRequest } from "next/server";
import { generateStructuredJsonFromText, isAiConfigured } from "@/lib/ai";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { authenticateRequest } from "@/lib/server-auth";
import {
  bidAdviceInputSchema,
  bidAdviceResponseSchema,
  type BidAdviceResponse,
  type MarketVerdict,
} from "@/lib/validations/ai";

type MarketBand =
  | "BELOW_MARKET"
  | "FAIR_MARKET"
  | "ABOVE_MARKET"
  | "SUSPICIOUSLY_HIGH";

interface ScoredBid {
  id: string;
  pricePerKg: number;
  estimatedTotalBdt: number;
  pickupEta: string | null;
  verified: boolean;
  ratingAvg: number;
  ratingCount: number;
  marketBand: MarketBand;
  suspiciousHighRisk: boolean;
  score: number;
}

function classifyMarketBand(
  pricePerKg: number,
  minPriceBdt: number,
  maxPriceBdt: number,
): MarketBand {
  if (pricePerKg < minPriceBdt) return "BELOW_MARKET";
  if (pricePerKg <= maxPriceBdt) return "FAIR_MARKET";
  if (pricePerKg <= maxPriceBdt * 1.35) return "ABOVE_MARKET";
  return "SUSPICIOUSLY_HIGH";
}

function buildDeterministicFallback(params: {
  scoredBids: ScoredBid[];
  minPriceBdt: number;
  maxPriceBdt: number;
  lang: "en" | "bn";
}): BidAdviceResponse {
  const { scoredBids, minPriceBdt, maxPriceBdt, lang } = params;
  const best = scoredBids[0]!;
  const hasSuspiciousRisk = scoredBids.some((b) => b.suspiciousHighRisk);
  const allBelowMarket = scoredBids.every((b) => b.marketBand === "BELOW_MARKET");

  let marketVerdict: MarketVerdict = "FAIR_OFFER";
  if (allBelowMarket || (best.suspiciousHighRisk && scoredBids.length === 1)) {
    marketVerdict = "WAIT_FOR_MORE";
  } else if (
    best.pricePerKg >= minPriceBdt + (maxPriceBdt - minPriceBdt) * 0.55 &&
    !best.suspiciousHighRisk
  ) {
    marketVerdict = "STRONG_OFFER";
  }

  let headline: string;
  let summary: string;

  if (lang === "bn") {
    if (marketVerdict === "STRONG_OFFER") {
      headline = "বাজারদর ও রেটিং অনুযায়ী এটি শক্তিশালী অফার";
      summary = `প্রস্তাবিত ৳${best.pricePerKg}/কেজি দর আজকের ৳${minPriceBdt}–৳${maxPriceBdt} বাজারদরের তুলনায় ভালো অবস্থানে আছে${best.ratingCount > 0 ? ` এবং ক্রেতার রেটিং ${best.ratingAvg.toFixed(1)}★` : ""}।`;
    } else if (marketVerdict === "FAIR_OFFER") {
      headline = "ন্যায্য বাজারদরের সাথে সামঞ্জস্যপূর্ণ অফার";
      summary = `৳${best.pricePerKg}/কেজি অফারটি আজকের ৳${minPriceBdt}–৳${maxPriceBdt} বাজারদরের মধ্যে রয়েছে। সময়সূচি মিললে অফারটি গ্রহণ করতে পারেন।`;
    } else {
      headline = "বর্তমান অফারগুলো বাজারদরের চেয়ে কম";
      summary = `এখন পর্যন্ত সর্বোচ্চ ৳${best.pricePerKg}/কেজি দর এসেছে, যা ৳${minPriceBdt}–৳${maxPriceBdt} বাজারদরের নিচে। আরও ভালো অফারের জন্য অপেক্ষা করতে পারেন।`;
    }
  } else {
    if (marketVerdict === "STRONG_OFFER") {
      headline = "Strong rate backed by a reliable buyer profile";
      summary = `At ৳${best.pricePerKg}/kg, this offer sits comfortably within or above today's ৳${minPriceBdt}–৳${maxPriceBdt}/kg market range${best.ratingCount > 0 ? ` with a ${best.ratingAvg.toFixed(1)}★ rating` : ""}.`;
    } else if (marketVerdict === "FAIR_OFFER") {
      headline = "Fair balance of market rate and buyer trust";
      summary = `The ৳${best.pricePerKg}/kg offer aligns with today's ৳${minPriceBdt}–৳${maxPriceBdt}/kg range. You can accept if the pickup timing suits you.`;
    } else {
      headline = "Current offers sit below typical market rates";
      summary = `Current bids are below the ৳${minPriceBdt}–৳${maxPriceBdt}/kg benchmark. Waiting a little longer may bring stronger offers.`;
    }
  }

  let cautionNote: string | null = null;
  if (hasSuspiciousRisk) {
    cautionNote =
      lang === "bn"
        ? "সতর্কতা: নতুন অ্যাকাউন্ট থেকে অস্বাভাবিক বেশি দর এসেছে—গ্রহণ করার আগে যাচাই করুন।"
        : "Caution: An unrated account offered an unusually high rate—verify carefully before accepting.";
  } else if (allBelowMarket) {
    cautionNote =
      lang === "bn"
        ? "সব অফারই আজকের সর্বনিম্ন বাজারদরের নিচে রয়েছে।"
        : "All current offers are below today's minimum market rate.";
  }

  return {
    recommendedBidId: best.id,
    marketVerdict,
    headline,
    summary,
    cautionNote,
  };
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD"]);
  if (auth.error) return auth.error;

  if (auth.user.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended.",
      403,
    );
  }

  const rl = await checkRateLimit({
    key: `ai:bidadvice:${auth.user.id}`,
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitErrorResponse(
      rl,
      "Bid advice limit reached (20 per hour). Please compare offers manually or try again later.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsedInput = bidAdviceInputSchema.safeParse(body);
  if (!parsedInput.success) {
    return validationErrorResponse(parsedInput.error);
  }

  const { postId, lang } = parsedInput.data;

  try {
    const post = await prisma.wastePost.findUnique({
      where: { id: postId },
      select: {
        id: true,
        sellerId: true,
        category: true,
        estimatedWeightKg: true,
        status: true,
        bids: {
          where: { status: "PENDING" },
          select: {
            id: true,
            pricePerKg: true,
            estimatedTotalBdt: true,
            pickupEta: true,
            recycler: {
              select: {
                ratingAvg: true,
                ratingCount: true,
                recycler: {
                  select: {
                    businessName: true,
                    verificationStatus: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!post) {
      return errorResponse("NOT_FOUND", "Waste post could not be found.", 404);
    }

    if (post.sellerId !== auth.user.id) {
      return errorResponse(
        "FORBIDDEN",
        "You can only request bid advice for your own posts.",
        403,
      );
    }

    if (post.status !== "OPEN" || post.bids.length === 0) {
      return errorResponse(
        "NO_PENDING_BIDS",
        "Bid advice is only available for open posts with at least one pending bid.",
        400,
      );
    }

    const dbRate = await prisma.marketRate.findUnique({
      where: { category: post.category },
    });
    const meta = WASTE_CATEGORY_META[post.category];
    const minPriceBdt = dbRate?.minPriceBdt ?? meta.defaultMin;
    const maxPriceBdt = dbRate?.maxPriceBdt ?? meta.defaultMax;
    const midRate = (minPriceBdt + maxPriceBdt) / 2;

    const scoredBids: ScoredBid[] = post.bids
      .map((bid) => {
        const ratingAvg = bid.recycler.ratingAvg ?? 0;
        const ratingCount = bid.recycler.ratingCount ?? 0;
        const verified =
          bid.recycler.recycler?.verificationStatus === "VERIFIED";
        const marketBand = classifyMarketBand(
          bid.pricePerKg,
          minPriceBdt,
          maxPriceBdt,
        );
        const suspiciousHighRisk =
          marketBand === "SUSPICIOUSLY_HIGH" && ratingCount === 0;

        const normalizedPrice = Math.min(bid.pricePerKg / Math.max(midRate, 1), 1.4);
        const trustBonus =
          (verified ? 0.25 : 0) +
          (ratingCount > 0 ? (ratingAvg / 5) * 0.25 : 0);
        const riskPenalty = suspiciousHighRisk ? 0.65 : 0;

        return {
          id: bid.id,
          pricePerKg: bid.pricePerKg,
          estimatedTotalBdt: bid.estimatedTotalBdt,
          pickupEta: bid.pickupEta,
          verified,
          ratingAvg,
          ratingCount,
          marketBand,
          suspiciousHighRisk,
          score: normalizedPrice + trustBonus - riskPenalty,
        };
      })
      .sort((a, b) => b.score - a.score);

    const fallback = buildDeterministicFallback({
      scoredBids,
      minPriceBdt,
      maxPriceBdt,
      lang,
    });

    if (!isAiConfigured()) {
      return successResponse(fallback);
    }

    const validBidIds = new Set(scoredBids.map((b) => b.id));
    const sanitizedBids = scoredBids.map((b, idx) => ({
      option: idx + 1,
      bidId: b.id,
      pricePerKgBdt: b.pricePerKg,
      estimatedTotalBdt: b.estimatedTotalBdt,
      marketBand: b.marketBand,
      suspiciousHighRisk: b.suspiciousHighRisk,
      verifiedRecycler: b.verified,
      ratingAvg: Number(b.ratingAvg.toFixed(1)),
      ratingCount: b.ratingCount,
      pickupEta: b.pickupEta ?? "Not specified",
    }));

    const langInstruction =
      lang === "bn"
        ? "Write headline, summary, and cautionNote (if any) in natural, everyday Bangladeshi Bengali (বাংলা)."
        : "Write headline, summary, and cautionNote (if any) in concise, natural Dhaka English.";

    const prompt = [
      "You are a neutral marketplace bid advisor for ReValue (Dhaka, Bangladesh).",
      "Help a household seller compare pending recycler offers objectively.",
      langInstruction,
      "",
      `Post category: ${post.category}`,
      `Estimated weight: ${post.estimatedWeightKg} kg`,
      `Today's Dhaka market rate benchmark: ৳${minPriceBdt}–৳${maxPriceBdt} per kg`,
      "",
      "Sanitized pending bids:",
      JSON.stringify(sanitizedBids, null, 2),
      "",
      "Return a single JSON object with these exact keys:",
      '{ "recommendedBidId": string, "marketVerdict": "STRONG_OFFER" | "FAIR_OFFER" | "WAIT_FOR_MORE", "headline": string, "summary": string, "cautionNote": string | null }',
      "",
      "Rules:",
      "- recommendedBidId: MUST be one of the exact bidId strings from the list above. Prefer reliable, fair-to-strong offers over unrated suspiciously-high offers.",
      "- marketVerdict: STRONG_OFFER, FAIR_OFFER, or WAIT_FOR_MORE.",
      "- headline: max 10 words in the requested language.",
      "- summary: 1–2 concise sentences in the requested language explaining why.",
      "- cautionNote: optional 1-line warning if a bid has suspiciousHighRisk=true or all bids are BELOW_MARKET; otherwise null.",
    ].join("\n");

    try {
      const aiResult = await generateStructuredJsonFromText({
        prompt,
        zodSchema: bidAdviceResponseSchema,
        temperature: 0.2,
      });

      const safeRecommendedId = validBidIds.has(aiResult.recommendedBidId)
        ? aiResult.recommendedBidId
        : fallback.recommendedBidId;

      return successResponse({
        ...aiResult,
        recommendedBidId: safeRecommendedId,
      });
    } catch (aiErr) {
      console.error("Bid advice AI fallback:", getErrorMessage(aiErr));
      return successResponse(fallback);
    }
  } catch (error) {
    console.error("Bid advice error:", getErrorMessage(error));
    return errorResponse(
      "BID_ADVICE_FAILED",
      "Unable to compare offers right now. Please review the bids below.",
      500,
    );
  }
}
