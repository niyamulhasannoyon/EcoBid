import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  getErrorMessage,
  successResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  getCommunityFeed,
  toCommunityErrorResponse,
} from "@/lib/community-service";
import {
  buildWeakEtag,
  isEtagMatch,
  toCompactFeedPost,
} from "@/lib/payload-opt";
import { authenticateRequest } from "@/lib/server-auth";
import { feedQuerySchema } from "@/lib/validations/community";

const PRIVATE_FEED_CACHE_CONTROL = "private, no-cache";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const rawQuery = {
    cursor: url.searchParams.get("cursor") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
    category: url.searchParams.get("category") || undefined,
    sort: url.searchParams.get("sort") || undefined,
    q: url.searchParams.get("q") || undefined,
    area: url.searchParams.get("area") || undefined,
    saved: url.searchParams.get("saved") ?? undefined,
    status: url.searchParams.get("status") || undefined,
  };

  const parsed = feedQuerySchema.safeParse(rawQuery);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const data = await getCommunityFeed({
      viewer: {
        userId: auth.user.id,
        role: auth.user.role,
        area: auth.user.area,
        lat: auth.user.lat,
        lng: auth.user.lng,
        isSuspended: auth.rawUser.isSuspended,
        commentBannedUntil: auth.rawUser.commentBannedUntil,
      },
      cursor: parsed.data.cursor,
      limit: parsed.data.limit,
      category: parsed.data.category,
      sort: parsed.data.sort,
      q: parsed.data.q,
      area: parsed.data.area,
      saved: parsed.data.saved,
      status: parsed.data.status,
    });

    const isCompactView = url.searchParams.get("view") === "compact";
    const responseData = isCompactView
      ? {
          ...data,
          posts: data.posts.map((post) => toCompactFeedPost(post)),
        }
      : data;

    const etag = buildWeakEtag(responseData);
    if (isEtagMatch(request.headers.get("if-none-match"), etag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": PRIVATE_FEED_CACHE_CONTROL,
        },
      });
    }

    const response = successResponse(responseData);
    response.headers.set("ETag", etag);
    response.headers.set("Cache-Control", PRIVATE_FEED_CACHE_CONTROL);
    return response;
  } catch (error) {
    const handled = toCommunityErrorResponse(error);
    if (handled) return handled;
    console.error("Failed to load community feed:", getErrorMessage(error));
    return errorResponse(
      "COMMUNITY_FEED_FAILED",
      "Unable to load community feed.",
      500,
    );
  }
}
