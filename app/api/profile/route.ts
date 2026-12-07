import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";
import { toPublicUser } from "@/lib/user";
import { profileUpdateSchema } from "@/lib/validations/auth";

export async function PATCH(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const {
      fullName,
      avatarUrl,
      area,
      lat,
      lng,
      serviceRadiusKm,
      vehicleType,
      isAvailable,
      nidPhotoUrl,
    } = parsed.data;
    const collectorUpdates: {
      serviceRadiusKm?: number;
      vehicleType?: "VAN" | "RICKSHAW_VAN" | "PICKUP_TRUCK" | "ON_FOOT";
      isAvailable?: boolean;
      nidPhotoUrl?: string | null;
    } = {};
    if (serviceRadiusKm !== undefined) {
      collectorUpdates.serviceRadiusKm = serviceRadiusKm;
    }
    if (vehicleType !== undefined) {
      collectorUpdates.vehicleType = vehicleType;
    }
    if (isAvailable !== undefined) {
      collectorUpdates.isAvailable = isAvailable;
    }
    if (nidPhotoUrl !== undefined) {
      collectorUpdates.nidPhotoUrl = nidPhotoUrl || null;
    }

    const updated = await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
        ...(area !== undefined ? { area } : {}),
        ...(lat !== undefined ? { lat } : {}),
        ...(lng !== undefined ? { lng } : {}),
        ...(Object.keys(collectorUpdates).length > 0 &&
        auth.user.role === "COLLECTOR"
          ? {
              collector: {
                update: collectorUpdates,
              },
            }
          : {}),
      },
      include: { collector: { include: { assignedHub: true } } },
    });

    return successResponse({ user: toPublicUser(updated) });
  } catch (error) {
    console.error("Profile update failed:", getErrorMessage(error));
    return errorResponse("PROFILE_UPDATE_FAILED", "Unable to update profile.", 500);
  }
}
