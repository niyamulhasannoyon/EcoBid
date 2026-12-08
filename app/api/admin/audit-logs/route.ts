import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import {
  getAuditTargetTypeAliases,
  normalizeAuditTargetType,
} from "@/lib/admin-audit-filter";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const targetType = normalizeAuditTargetType(searchParams.get("targetType"));
    const query = searchParams.get("q")?.trim() ?? "";
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? "25") || 25));

    const andFilters: Prisma.AdminAuditLogWhereInput[] = [];
    if (targetType) {
      const aliases = getAuditTargetTypeAliases(targetType);
      if (aliases.length === 1) {
        andFilters.push({
          targetType: { equals: aliases[0], mode: "insensitive" },
        });
      } else {
        andFilters.push({
          OR: aliases.map((alias) => ({
            targetType: { equals: alias, mode: "insensitive" },
          })),
        });
      }
    }
    if (query) {
      andFilters.push({
        OR: [
          { action: { contains: query, mode: "insensitive" } },
          { targetId: { contains: query, mode: "insensitive" } },
          { admin: { fullName: { contains: query, mode: "insensitive" } } },
          { admin: { email: { contains: query, mode: "insensitive" } } },
        ],
      });
    }

    const where: Prisma.AdminAuditLogWhereInput =
      andFilters.length > 0 ? { AND: andFilters } : {};

    const [total, logs] = await Promise.all([
      prisma.adminAuditLog.count({ where }),
      prisma.adminAuditLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          admin: {
            select: { id: true, fullName: true, email: true },
          },
        },
      }),
    ]);

    return successResponse({
      logs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId,
        meta: (l.meta as Record<string, unknown> | null) ?? null,
        createdAt: l.createdAt.toISOString(),
        admin: l.admin,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Failed to fetch audit logs:", getErrorMessage(error));
    return errorResponse("AUDIT_FETCH_FAILED", "Unable to load audit logs.", 500);
  }
}
