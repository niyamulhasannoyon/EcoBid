import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const [
      recyclers,
      rates,
      disputes,
      passwordResets,
      totalPosts,
      completedPickups,
    ] = await Promise.all([
      prisma.recyclerProfile.findMany({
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
      }),
      prisma.marketRate.findMany(),
      prisma.dispute.findMany({
        include: {
          reporter: {
            select: { id: true, fullName: true, phone: true, role: true },
          },
          post: {
            select: {
              id: true,
              title: true,
              category: true,
              area: true,
              status: true,
            },
          },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      }),
      prisma.passwordResetRequest.findMany({
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 50,
      }),
      prisma.wastePost.count(),
      prisma.pickupTransaction.count(),
    ]);

    const categoryOrder = [
      "PLASTIC",
      "PAPER_CARDBOARD",
      "METAL_IRON",
      "GLASS",
      "E_WASTE",
    ] as const;

    rates.sort(
      (a, b) =>
        categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category),
    );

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
      rates,
      disputes: disputes.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
      passwordResets: passwordResets.map((req) => ({
        id: req.id,
        identifier: req.identifier,
        status: req.status,
        createdAt: req.createdAt.toISOString(),
      })),
      stats: {
        totalPosts,
        completedPickups,
        pendingRecyclers: recyclers.filter((r) => r.verificationStatus === "PENDING")
          .length,
        openDisputes: disputes.filter((d) => d.status === "OPEN").length,
        pendingResets: passwordResets.filter((r) => r.status === "PENDING").length,
      },
    });
  } catch (error) {
    console.error("Failed to fetch admin overview:", getErrorMessage(error));
    return errorResponse("ADMIN_FETCH_FAILED", "Unable to load admin data.", 500);
  }
}
