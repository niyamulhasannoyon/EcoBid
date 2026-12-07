import { Prisma } from "@prisma/client";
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
import { updateHubSchema } from "@/lib/validations/rewards";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = updateHubSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { id } = await context.params;
  try {
    const hub = await prisma.hub.update({
      where: { id },
      data: parsed.data,
      include: {
        inventory: { orderBy: { category: "asc" } },
        _count: { select: { collectors: true } },
      },
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "hubs" },
    });

    return successResponse({
      hub: {
        ...hub,
        createdAt: hub.createdAt.toISOString(),
        updatedAt: hub.updatedAt.toISOString(),
        collectorCount: hub._count.collectors,
        inventory: hub.inventory.map((inv) => ({
          ...inv,
          updatedAt: inv.updatedAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse("NOT_FOUND", "Hub not found.", 404);
    }
    console.error("Failed to update hub:", getErrorMessage(error));
    return errorResponse("HUB_UPDATE_FAILED", "Unable to update hub.", 500);
  }
}
