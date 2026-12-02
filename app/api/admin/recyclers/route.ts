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
      statusParam === "VERIFIED" ||
      statusParam === "REJECTED"
        ? statusParam
        : undefined;

    const recyclers = await prisma.recyclerProfile.findMany({
      where: statusFilter ? { verificationStatus: statusFilter } : undefined,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            area: true,
            ratingAvg: true,
            ratingCount: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
    });

    return successResponse({
      recyclers: recyclers.map((r) => ({
        id: r.id,
        userId: r.userId,
        businessName: r.businessName,
        nidNumber: r.nidNumber,
        nidPhotoUrl: r.nidPhotoUrl,
        serviceRadiusKm: r.serviceRadiusKm,
        verificationStatus: r.verificationStatus,
        verifiedAt: r.verifiedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        user: {
          ...r.user,
          createdAt: r.user.createdAt.toISOString(),
        },
      })),
    });
  } catch (error) {
    console.error("Failed to fetch recyclers:", getErrorMessage(error));
    return errorResponse(
      "RECYCLERS_FETCH_FAILED",
      "Unable to load recycler queue.",
      500,
    );
  }
}
