import type { Prisma, WasteCategory } from "@prisma/client";
import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { getUnreadChatCountsByBidIds } from "@/lib/chat-service";
import { prisma } from "@/lib/db";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import { buildWastePostSearchWhere } from "@/lib/search";
import { authenticateRequest } from "@/lib/server-auth";
import {
  createWastePostSchema,
  wasteCategorySchema,
} from "@/lib/validations/marketplace";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (auth.error) return auth.error;

  try {
    const { user, rawUser } = auth;
    const url = new URL(request.url);
    const categoryParam = url.searchParams.get("category");
    const searchParam = url.searchParams.get("q")?.trim() ?? "";
    const cursorParam = url.searchParams.get("cursor")?.trim() || null;
    const rawLimit = Number(url.searchParams.get("limit") ?? "20");
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(50, Math.floor(rawLimit)))
      : 20;

    const parsedCategory = categoryParam
      ? wasteCategorySchema.safeParse(categoryParam)
      : null;
    const categoryFilter: WasteCategory | undefined = parsedCategory?.success
      ? parsedCategory.data
      : undefined;

    // Legacy dashboard/orders endpoint: HOUSEHOLD stays strictly owner-scoped here;
    // cross-household browsing uses GET /api/community/posts with serializeFeedPost().
    if (user.role === "HOUSEHOLD") {
      const posts = await prisma.wastePost.findMany({
        where: {
          sellerId: user.id,
          ...(categoryFilter ? { category: categoryFilter } : {}),
        },
        include: fullPostInclude,
        orderBy: { createdAt: "desc" },
      });

      const unreadChatMap = await getUnreadChatCountsByBidIds(
        posts.flatMap((p) => p.bids.map((b) => b.id)),
        user.id,
      );

      const serialized = posts.map((post) =>
        serializeWastePost(post, {
          userId: user.id,
          lat: user.lat,
          lng: user.lng,
          unreadChatMap,
        }),
      );

      const totalRecycledKg = posts.reduce(
        (sum, p) => sum + (p.transaction?.actualWeightKg ?? 0),
        0,
      );
      const totalEarnedBdt = posts.reduce(
        (sum, p) => sum + (p.transaction?.totalAmountBdt ?? 0),
        0,
      );
      const activePostsCount = posts.filter((p) =>
        ["OPEN", "BID_ACCEPTED", "PICKUP_IN_PROGRESS"].includes(p.status),
      ).length;
      const pendingBidsCount = posts
        .filter((p) => p.status === "OPEN")
        .reduce(
          (sum, p) => sum + p.bids.filter((b) => b.status === "PENDING").length,
          0,
        );

      return successResponse({
        posts: serialized,
        stats: {
          totalRecycledKg: Math.round(totalRecycledKg * 10) / 10,
          totalEarnedBdt: Math.round(totalEarnedBdt),
          activePostsCount,
          pendingBidsCount,
        },
      });
    }

    if (user.role === "RECYCLER") {
      const serviceRadius = rawUser.recycler?.serviceRadiusKm ?? 15;
      const hasCoords =
        typeof user.lat === "number" && typeof user.lng === "number";

      const boundingBoxFilter: Prisma.WastePostWhereInput = hasCoords
        ? (() => {
            const lat = user.lat as number;
            const lng = user.lng as number;
            const latDelta = serviceRadius / 111.32;
            const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
            const lngDelta = serviceRadius / (111.32 * cosLat);
            return {
              OR: [
                { lat: null },
                { lng: null },
                {
                  lat: { gte: lat - latDelta, lte: lat + latDelta },
                  lng: { gte: lng - lngDelta, lte: lng + lngDelta },
                },
              ],
            };
          })()
        : {};

      const searchFilter = buildWastePostSearchWhere(searchParam);

      const [openPosts, assignedPosts] = await Promise.all([
        prisma.wastePost.findMany({
          where: {
            AND: [
              { status: "OPEN", isHidden: false },
              ...(categoryFilter ? [{ category: categoryFilter }] : []),
              boundingBoxFilter,
              ...(searchFilter ? [searchFilter] : []),
            ],
          },
          include: fullPostInclude,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: limit + 1,
          ...(cursorParam ? { cursor: { id: cursorParam }, skip: 1 } : {}),
        }),
        cursorParam
          ? Promise.resolve([])
          : prisma.wastePost.findMany({
              where: {
                acceptedBid: { recyclerId: user.id },
              },
              include: fullPostInclude,
              orderBy: { updatedAt: "desc" },
            }),
      ]);

      const hasMore = openPosts.length > limit;
      const pageRows = hasMore ? openPosts.slice(0, limit) : openPosts;
      const nextCursor = hasMore
        ? (pageRows[pageRows.length - 1]?.id ?? null)
        : null;

      const unreadChatMap = await getUnreadChatCountsByBidIds(
        [...pageRows, ...assignedPosts]
          .flatMap((p) => p.bids.filter((b) => b.recyclerId === user.id).map((b) => b.id)),
        user.id,
      );

      const serializeForRecycler = (post: (typeof openPosts)[number]) =>
        serializeWastePost(post, {
          userId: user.id,
          lat: user.lat,
          lng: user.lng,
          unreadChatMap,
        });

      const feedPosts = pageRows.map(serializeForRecycler).filter((post) => {
        if (
          post.distanceKm !== null &&
          post.distanceKm !== undefined &&
          post.distanceKm > serviceRadius
        ) {
          return false;
        }
        return true;
      });

      const pickups = assignedPosts.map(serializeForRecycler);

      return successResponse({
        posts: feedPosts,
        pickups,
        nextCursor,
      });
    }

    // ADMIN
    const allPosts = await prisma.wastePost.findMany({
      include: fullPostInclude,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return successResponse({
      posts: allPosts.map((post) =>
        serializeWastePost(post, { userId: user.id }),
      ),
    });
  } catch (error) {
    console.error("Failed to fetch waste posts:", getErrorMessage(error));
    return errorResponse("POSTS_FETCH_FAILED", "Unable to load waste listings.", 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request, ["HOUSEHOLD"]);
  if (auth.error) return auth.error;

  if (auth.rawUser.isSuspended) {
    return errorResponse(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended in read-only mode.",
      403,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = createWastePostSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const data = parsed.data;
    const created = await prisma.wastePost.create({
      data: {
        sellerId: auth.user.id,
        category: data.category,
        title: data.title,
        description: data.description,
        estimatedWeightKg: data.estimatedWeightKg,
        photos: data.photos,
        address: data.address,
        area: data.area,
        lat: data.lat ?? auth.user.lat ?? null,
        lng: data.lng ?? auth.user.lng ?? null,
        pickupWindow: data.pickupWindow,
        status: "OPEN",
      },
      include: fullPostInclude,
    });

    publishRealtimeEvent({
      type: "community:post_created",
      payload: {
        postId: created.id,
        area: created.area,
        category: created.category,
      },
    });
    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "posts" },
    });

    return successResponse(
      {
        post: serializeWastePost(created, {
          userId: auth.user.id,
          lat: auth.user.lat,
          lng: auth.user.lng,
        }),
      },
      201,
    );
  } catch (error) {
    console.error("Failed to create waste post:", getErrorMessage(error));
    return errorResponse("POST_CREATE_FAILED", "Unable to publish listing.", 500);
  }
}
