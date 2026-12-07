import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const statusParam = new URL(request.url).searchParams.get("status");
    const statusFilter =
      statusParam === "PENDING" ||
      statusParam === "APPROVED" ||
      statusParam === "FULFILLED" ||
      statusParam === "REJECTED"
        ? statusParam
        : undefined;

    const redemptions = await prisma.rewardRedemption.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      include: {
        benefit: {
          select: {
            id: true,
            titleEn: true,
            titleBn: true,
            benefitType: true,
            monetaryValueBdt: true,
          },
        },
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            role: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    });

    return successResponse({
      redemptions: redemptions.map((r) => ({
        ...r,
        processedAt: r.processedAt ? r.processedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch redemptions:", getErrorMessage(error));
    return errorResponse(
      "REDEMPTIONS_FETCH_FAILED",
      "Unable to load redemption queue.",
      500,
    );
  }
}
