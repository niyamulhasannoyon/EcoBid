import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const disputes = await prisma.dispute.findMany({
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
    });

    return successResponse({
      disputes: disputes.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch disputes:", getErrorMessage(error));
    return errorResponse(
      "DISPUTES_FETCH_FAILED",
      "Unable to load disputes.",
      500,
    );
  }
}
