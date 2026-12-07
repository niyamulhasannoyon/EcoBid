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

    const collectors = await prisma.collectorProfile.findMany({
      where: statusFilter ? { verificationStatus: statusFilter } : undefined,
      include: {
        assignedHub: {
          select: { id: true, name: true, area: true },
        },
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            area: true,
            ratingAvg: true,
            ratingCount: true,
            rewardPoints: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
    });

    return successResponse({
      collectors: collectors.map((c) => ({
        id: c.id,
        userId: c.userId,
        businessName: c.businessName,
        nidNumber: c.nidNumber,
        nidPhotoUrl: c.nidPhotoUrl,
        serviceRadiusKm: c.serviceRadiusKm,
        assignedHubId: c.assignedHubId,
        assignedHub: c.assignedHub,
        vehicleType: c.vehicleType,
        isAvailable: c.isAvailable,
        verificationStatus: c.verificationStatus,
        verifiedAt: c.verifiedAt?.toISOString() ?? null,
        createdAt: c.createdAt.toISOString(),
        user: {
          ...c.user,
          createdAt: c.user.createdAt.toISOString(),
        },
      })),
    });
  } catch (error) {
    console.error("Failed to fetch collectors:", getErrorMessage(error));
    return errorResponse(
      "COLLECTORS_FETCH_FAILED",
      "Unable to load collector queue.",
      500,
    );
  }
}
