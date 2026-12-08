import { NextRequest, NextResponse } from "next/server";
import {
  normalizeStoredAssetKey,
  resolveStoredAssetAccess,
  type StoredAssetUser,
} from "@/lib/asset-access";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key: segments } = await context.params;
  const normalizedKey = normalizeStoredAssetKey(segments);
  if (!normalizedKey) {
    return NextResponse.json(
      { error: "Invalid asset key" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  let user: StoredAssetUser | null = null;
  let isOwner = false;

  if (normalizedKey.startsWith("nid/")) {
    const auth = await authenticateRequest(request);
    if (!auth.error) {
      user = auth.user;
      const keyOwnerSegment = normalizedKey.split("/")[1];
      const safeUserId = auth.user.id.replace(/[^a-zA-Z0-9_-]/g, "");
      const matchesKeyOwner = Boolean(safeUserId && keyOwnerSegment === safeUserId);
      const matchesCollectorNid =
        auth.rawUser.collector?.nidPhotoUrl === `/api/uploads/file/${normalizedKey}`;
      isOwner = matchesKeyOwner || matchesCollectorNid;
    }
  }

  const decision = resolveStoredAssetAccess({
    key: normalizedKey,
    user,
    isOwner,
  });

  if (!decision.allowed) {
    const message =
      decision.status === 401
        ? "Unauthorized"
        : decision.status === 403
          ? "Forbidden"
          : "Invalid asset key";
    return NextResponse.json(
      { error: message },
      {
        status: decision.status,
        headers: { "Cache-Control": decision.cacheControl },
      },
    );
  }

  const asset = await prisma.storedAsset.findUnique({
    where: { key: normalizedKey },
    select: { contentType: true, data: true },
  });

  if (!asset) {
    return NextResponse.json(
      { error: "Not found" },
      {
        status: 404,
        headers: { "Cache-Control": decision.cacheControl },
      },
    );
  }

  return new NextResponse(Buffer.from(asset.data), {
    status: 200,
    headers: {
      "Content-Type": asset.contentType,
      "Cache-Control": decision.cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
