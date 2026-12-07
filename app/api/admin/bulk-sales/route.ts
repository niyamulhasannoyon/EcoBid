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
import { createBulkSaleSchema } from "@/lib/validations/rewards";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const batches = await prisma.bulkSaleBatch.findMany({
      include: {
        hub: { select: { id: true, name: true, area: true } },
        soldByAdmin: { select: { id: true, fullName: true } },
      },
      orderBy: { soldAt: "desc" },
      take: 100,
    });

    return successResponse({
      batches: batches.map((b) => ({
        ...b,
        soldAt: b.soldAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch bulk sales:", getErrorMessage(error));
    return errorResponse(
      "BULK_SALES_FETCH_FAILED",
      "Unable to load bulk sale batches.",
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

  const parsed = createBulkSaleSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const { hubId, category, buyerName, buyerContact, weightSoldKg, pricePerKgBdt, notes } =
    parsed.data;

  try {
    const batch = await prisma.$transaction(async (tx) => {
      const inventory = await tx.hubInventory.findUnique({
        where: {
          hubId_category: { hubId, category },
        },
      });

      if (!inventory || inventory.availableWeightKg < weightSoldKg) {
        const available = inventory?.availableWeightKg ?? 0;
        throw new Error(`INSUFFICIENT_STOCK:${available}`);
      }

      const decremented = await tx.hubInventory.updateMany({
        where: {
          hubId,
          category,
          availableWeightKg: { gte: weightSoldKg },
        },
        data: {
          availableWeightKg: { decrement: weightSoldKg },
          totalSoldKg: { increment: weightSoldKg },
        },
      });

      if (decremented.count !== 1) {
        throw new Error(`INSUFFICIENT_STOCK:${inventory.availableWeightKg}`);
      }

      const totalRevenueBdt =
        Math.round(weightSoldKg * pricePerKgBdt * 100) / 100;

      const created = await tx.bulkSaleBatch.create({
        data: {
          hubId,
          category,
          buyerName,
          buyerContact,
          weightSoldKg,
          pricePerKgBdt,
          totalRevenueBdt,
          notes: notes || null,
          soldByAdminId: auth.user.id,
        },
        include: {
          hub: { select: { id: true, name: true, area: true } },
          soldByAdmin: { select: { id: true, fullName: true } },
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: auth.user.id,
          action: "RECORD_BULK_SALE",
          targetType: "BulkSaleBatch",
          targetId: created.id,
          meta: {
            hubId,
            category,
            weightSoldKg,
            pricePerKgBdt,
            totalRevenueBdt,
            buyerName,
          },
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
        batch: {
          ...batch,
          soldAt: batch.soldAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INSUFFICIENT_STOCK:")) {
      const avail = error.message.split(":")[1] ?? "0";
      return errorResponse(
        "INSUFFICIENT_STOCK",
        `Available hub stock is only ${avail} kg for this category.`,
        400,
        { weightSoldKg: [`Only ${avail} kg available in stock`] },
      );
    }
    console.error("Failed to record bulk sale:", getErrorMessage(error));
    return errorResponse(
      "BULK_SALE_FAILED",
      "Unable to record bulk sale batch.",
      500,
    );
  }
}
