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
import { createHubSchema } from "@/lib/validations/rewards";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const hubs = await prisma.hub.findMany({
      include: {
        inventory: { orderBy: { category: "asc" } },
        _count: { select: { collectors: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return successResponse({
      hubs: hubs.map((h) => ({
        id: h.id,
        name: h.name,
        area: h.area,
        address: h.address,
        lat: h.lat,
        lng: h.lng,
        isActive: h.isActive,
        createdAt: h.createdAt.toISOString(),
        updatedAt: h.updatedAt.toISOString(),
        collectorCount: h._count.collectors,
        inventory: h.inventory.map((inv) => ({
          ...inv,
          updatedAt: inv.updatedAt.toISOString(),
        })),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch hubs:", getErrorMessage(error));
    return errorResponse("HUBS_FETCH_FAILED", "Unable to load hubs.", 500);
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

  const parsed = createHubSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const hub = await prisma.$transaction(async (tx) => {
      const created = await tx.hub.create({
        data: {
          name: parsed.data.name,
          area: parsed.data.area,
          address: parsed.data.address,
          lat: parsed.data.lat ?? null,
          lng: parsed.data.lng ?? null,
          isActive: parsed.data.isActive,
        },
        include: { inventory: true },
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action: "CREATE_HUB",
          targetType: "Hub",
          targetId: created.id,
          meta: { name: created.name, area: created.area },
        },
      });

      return created;
    });

    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "hubs" },
    });

    return successResponse(
      {
        hub: {
          ...hub,
          createdAt: hub.createdAt.toISOString(),
          updatedAt: hub.updatedAt.toISOString(),
          collectorCount: 0,
          inventory: [],
        },
      },
      201,
    );
  } catch (error) {
    console.error("Failed to create hub:", getErrorMessage(error));
    return errorResponse("HUB_CREATE_FAILED", "Unable to create hub.", 500);
  }
}
