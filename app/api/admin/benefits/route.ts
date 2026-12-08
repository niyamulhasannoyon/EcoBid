import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { authenticateRequest } from "@/lib/server-auth";
import { createBenefitSchema } from "@/lib/validations/rewards";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const benefits = await prisma.rewardBenefit.findMany({
      orderBy: [{ isActive: "desc" }, { pointsRequired: "asc" }],
    });

    return successResponse({
      benefits: benefits.map((b) => ({
        ...b,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch benefits:", getErrorMessage(error));
    return errorResponse(
      "BENEFITS_FETCH_FAILED",
      "Unable to load reward benefits.",
      500,
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = createBenefitSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const benefit = await prisma.$transaction(async (tx) => {
      const created = await tx.rewardBenefit.create({
        data: {
          titleEn: parsed.data.titleEn,
          titleBn: parsed.data.titleBn,
          descriptionEn: parsed.data.descriptionEn,
          descriptionBn: parsed.data.descriptionBn,
          benefitType: parsed.data.benefitType,
          pointsRequired: parsed.data.pointsRequired,
          monetaryValueBdt: parsed.data.monetaryValueBdt ?? null,
          targetRole: parsed.data.targetRole,
          stock: parsed.data.stock ?? null,
          isActive: parsed.data.isActive,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action: "CREATE_REWARD_BENEFIT",
          targetType: "REWARD_BENEFIT",
          targetId: created.id,
          meta: { titleEn: created.titleEn, pointsRequired: created.pointsRequired },
        },
      });

      return created;
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "rewards" },
    });

    return successResponse(
      {
        benefit: {
          ...benefit,
          createdAt: benefit.createdAt.toISOString(),
          updatedAt: benefit.updatedAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    console.error("Failed to create benefit:", getErrorMessage(error));
    return errorResponse(
      "BENEFIT_CREATE_FAILED",
      "Unable to create reward benefit.",
      500,
    );
  }
}
