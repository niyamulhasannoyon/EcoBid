import type { WasteCategory } from "@prisma/client";
import { NextRequest } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { fullPostInclude, serializeWastePost } from "@/lib/post-serializer";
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
    const searchParam = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    const parsedCategory = categoryParam
      ? wasteCategorySchema.safeParse(categoryParam)
      : null;
    const categoryFilter: WasteCategory | undefined = parsedCategory?.success
      ? parsedCategory.data
      : undefined;

    if (user.role === "HOUSEHOLD") {
      const posts = await prisma.wastePost.findMany({
        where: {
          sellerId: user.id,
          ...(categoryFilter ? { category: categoryFilter } : {}),
        },
        include: fullPostInclude,
        orderBy: { createdAt: "desc" },
      });

      const serialized = posts.map((post) =>
        serializeWastePost(post, {
          userId: user.id,
          lat: user.lat,
          lng: user.lng,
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
      const openPosts = await prisma.wastePost.findMany({
        where: {
          status: "OPEN",
          ...(categoryFilter ? { category: categoryFilter } : {}),
        },
        include: fullPostInclude,
        orderBy: { createdAt: "desc" },
      });

      const assignedPosts = await prisma.wastePost.findMany({
        where: {
          acceptedBid: { recyclerId: user.id },
        },
        include: fullPostInclude,
        orderBy: { updatedAt: "desc" },
      });

      const serviceRadius = rawUser.recycler?.serviceRadiusKm ?? 15;
      const serializeForRecycler = (post: (typeof openPosts)[number]) =>
        serializeWastePost(post, {
          userId: user.id,
          lat: user.lat,
          lng: user.lng,
        });

      const feedPosts = openPosts
        .map(serializeForRecycler)
        .filter((post) => {
          if (
            post.distanceKm !== null &&
            post.distanceKm !== undefined &&
            post.distanceKm > serviceRadius
          ) {
            return false;
          }
          if (searchParam) {
            const haystack =
              `${post.title} ${post.description} ${post.area}`.toLowerCase();
            if (!haystack.includes(searchParam)) return false;
          }
          return true;
        });

      const pickups = assignedPosts.map(serializeForRecycler);

      return successResponse({
        posts: feedPosts,
        pickups,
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
