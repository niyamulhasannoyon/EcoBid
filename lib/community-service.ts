import {
  NotificationType,
  Prisma,
  ReportReason,
  ReportTargetType,
  UserRole,
  WasteCategory,
} from "@prisma/client";
import { errorResponse } from "@/lib/api-response";
import {
  COMMENT_EDIT_WINDOW_MS,
  COMMENT_SPAM_WINDOW_MS,
  formatFeedDisplayName,
  getAvatarInitials,
  getAvatarTone,
  LIKE_NOTIFICATION_BATCH_WINDOW_MS,
  SOLD_POST_LOOKBACK_DAYS,
} from "@/lib/community-config";
import {
  normalizeForSpamCheck,
  validateCommentContent,
} from "@/lib/community-moderation";
import { prisma } from "@/lib/db";
import { getUnreadChatCountsByPostIds } from "@/lib/chat-service";
import { haversineDistanceKm } from "@/lib/geo";
import {
  buildFeedPostSelect,
  feedCommentSelect,
  serializeFeedComment,
  serializeFeedPost,
} from "@/lib/post-serializer";
import {
  buildAreaFilterWhere,
  buildWastePostSearchWhere,
  scoreWastePostSearchMatch,
} from "@/lib/search";
import type {
  CommentSort,
  CommunityCommentItem,
  CommunityPostItem,
  CommunityPostLiker,
  ContentReportItem,
  FeedSort,
  FeedStatusFilter,
  NotificationItem,
} from "@/types/community";

export class CommunityServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function toCommunityErrorResponse(error: unknown) {
  if (error instanceof CommunityServiceError) {
    return errorResponse(error.code, error.message, error.status, error.fieldErrors);
  }
  return null;
}

export interface CommunityViewer {
  userId: string;
  role: UserRole;
  area: string;
  lat?: number | null;
  lng?: number | null;
  isSuspended?: boolean;
  commentBannedUntil?: Date | null;
}

export function assertActiveAccount(viewer: { isSuspended?: boolean }) {
  if (viewer.isSuspended) {
    throw new CommunityServiceError(
      "ACCOUNT_SUSPENDED",
      "Your account is currently suspended in read-only mode.",
      403,
    );
  }
}

export function assertCanComment(viewer: {
  isSuspended?: boolean;
  commentBannedUntil?: Date | null;
}) {
  assertActiveAccount(viewer);
  if (viewer.commentBannedUntil && viewer.commentBannedUntil > new Date()) {
    throw new CommunityServiceError(
      "COMMENT_BANNED",
      `Commenting is temporarily restricted until ${viewer.commentBannedUntil.toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}.`,
      403,
    );
  }
}

export async function createNotificationRecord(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    type: NotificationType;
    postId?: string | null;
    commentId?: string | null;
    actorId?: string | null;
  },
) {
  const {
    userId,
    type,
    postId = null,
    commentId = null,
    actorId = null,
  } = params;
  if (actorId && actorId === userId) return;

  if (type === "POST_LIKED" && postId) {
    const batchSince = new Date(Date.now() - LIKE_NOTIFICATION_BATCH_WINDOW_MS);
    const existing = await tx.notification.findFirst({
      where: {
        userId,
        type: "POST_LIKED",
        postId,
        readAt: null,
        createdAt: { gte: batchSince },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    if (existing) {
      await tx.notification.update({
        where: { id: existing.id },
        data: {
          actorId,
          createdAt: new Date(),
        },
      });
      return;
    }
  }

  if (type === "NEW_PICKUP_MESSAGE" && postId) {
    const chatBatchSince = new Date(Date.now() - 3 * 60 * 1000);
    const existing = await tx.notification.findFirst({
      where: {
        userId,
        type: "NEW_PICKUP_MESSAGE",
        postId,
        actorId,
        readAt: null,
        createdAt: { gte: chatBatchSince },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    if (existing) {
      await tx.notification.update({
        where: { id: existing.id },
        data: { createdAt: new Date() },
      });
      return;
    }
  }

  await tx.notification.create({
    data: {
      userId,
      type,
      postId,
      commentId,
      actorId,
    },
  });
}

async function fetchRecentCommentsByPostIds(
  postIds: string[],
  viewer: { userId: string; role: UserRole },
  postSellerMap: Map<string, string>,
): Promise<Map<string, CommunityCommentItem[]>> {
  const map = new Map<string, CommunityCommentItem[]>();
  if (postIds.length === 0) return map;

  const topRows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM (
      SELECT
        id,
        ROW_NUMBER() OVER (PARTITION BY "postId" ORDER BY "createdAt" DESC, id DESC) AS rn
      FROM "PostComment"
      WHERE "postId" IN (${Prisma.join(postIds)})
        AND "parentId" IS NULL
        AND status = 'VISIBLE'
    ) ranked
    WHERE rn <= 2
  `;

  const commentIds = topRows.map((r) => r.id);
  if (commentIds.length === 0) return map;

  const [comments, replyCounts, viewerLikes] = await Promise.all([
    prisma.postComment.findMany({
      where: { id: { in: commentIds } },
      select: feedCommentSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    prisma.postComment.groupBy({
      by: ["parentId"],
      where: {
        parentId: { in: commentIds },
        status: "VISIBLE",
      },
      _count: { _all: true },
    }),
    prisma.commentLike.findMany({
      where: {
        userId: viewer.userId,
        commentId: { in: commentIds },
      },
      select: { commentId: true },
    }),
  ]);

  const replyCountMap = new Map<string, number>();
  for (const row of replyCounts) {
    if (row.parentId) replyCountMap.set(row.parentId, row._count._all);
  }
  const viewerLikedSet = new Set(viewerLikes.map((l) => l.commentId));
  const nowMs = Date.now();

  for (const c of comments) {
    const sellerId = postSellerMap.get(c.postId) ?? "";
    const serialized = serializeFeedComment(c, viewer, sellerId, {
      viewerLikedIds: viewerLikedSet,
      replyCount: replyCountMap.get(c.id) ?? 0,
      nowMs,
    });
    const list = map.get(c.postId) ?? [];
    list.push(serialized);
    map.set(c.postId, list);
  }

  return map;
}

export async function getCommunityFeed(params: {
  viewer: CommunityViewer;
  cursor?: string;
  limit: number;
  category?: WasteCategory;
  sort: FeedSort;
  q?: string;
  area?: string;
  saved?: boolean;
  status: FeedStatusFilter;
}): Promise<{ posts: CommunityPostItem[]; nextCursor: string | null; totalCount: number }> {
  const { viewer, cursor, limit, category, sort, q, area, saved, status } = params;
  const soldCutoff = new Date(
    Date.now() - SOLD_POST_LOOKBACK_DAYS * 24 * 60 * 60 * 1000,
  );

  const statusFilter: Prisma.WastePostWhereInput =
    status === "OPEN"
      ? { status: "OPEN" }
      : status === "COMPLETED"
        ? {
            status: {
              in: [
                "COLLECTOR_ASSIGNED",
                "PICKUP_IN_PROGRESS",
                "COLLECTED",
                "RECEIVED_AT_HUB",
                "COMPLETED",
              ],
            },
            updatedAt: { gte: soldCutoff },
          }
        : {
            OR: [
              { status: "OPEN" },
              {
                status: {
                  in: [
                    "COLLECTOR_ASSIGNED",
                    "PICKUP_IN_PROGRESS",
                    "COLLECTED",
                    "RECEIVED_AT_HUB",
                    "COMPLETED",
                  ],
                },
                updatedAt: { gte: soldCutoff },
              },
            ],
          };

  const searchWhere = q ? buildWastePostSearchWhere(q) : null;
  const areaWhere = area ? buildAreaFilterWhere(area) : null;

  const where: Prisma.WastePostWhereInput = {
    AND: [
      { isHidden: false },
      { seller: { isSuspended: false } },
      statusFilter,
      ...(category ? [{ category }] : []),
      ...(areaWhere ? [areaWhere] : []),
      ...(saved ? [{ saves: { some: { userId: viewer.userId } } }] : []),
      ...(searchWhere ? [searchWhere] : []),
    ],
  };

  const feedSelect = buildFeedPostSelect(viewer.userId);
  let pageRows: Array<Prisma.WastePostGetPayload<{ select: typeof feedSelect }>> = [];
  let nextCursor: string | null = null;

  const hasViewerCoords =
    typeof viewer.lat === "number" && typeof viewer.lng === "number";

  const totalCountPromise = prisma.wastePost.count({ where });

  if (sort === "relevance" && q && q.trim().length > 0) {
    const candidates = await prisma.wastePost.findMany({
      where,
      select: {
        id: true,
        title: true,
        description: true,
        area: true,
        category: true,
        pickupWindow: true,
        createdAt: true,
        seller: { select: { fullName: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 300,
    });

    const scored = candidates.map((c) => ({
      id: c.id,
      score: scoreWastePostSearchMatch(c, q),
      createdAtMs: c.createdAt.getTime(),
    }));

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
      return b.id.localeCompare(a.id);
    });

    const startIdx = cursor
      ? Math.max(0, scored.findIndex((item) => item.id === cursor) + 1)
      : 0;
    const slice = scored.slice(startIdx, startIdx + limit + 1);
    const hasMore = slice.length > limit;
    const pageIds = (hasMore ? slice.slice(0, limit) : slice).map((s) => s.id);
    nextCursor = hasMore ? (pageIds[pageIds.length - 1] ?? null) : null;

    if (pageIds.length > 0) {
      const hydrated = await prisma.wastePost.findMany({
        where: { id: { in: pageIds } },
        select: feedSelect,
      });
      const byId = new Map(hydrated.map((p) => [p.id, p]));
      pageRows = pageIds
        .map((id) => byId.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
    }
  } else if (sort === "nearby" && hasViewerCoords) {
    const candidates = await prisma.wastePost.findMany({
      where,
      select: { id: true, lat: true, lng: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 400,
    });

    const withDist = candidates.map((c) => ({
      id: c.id,
      dist: haversineDistanceKm(viewer.lat, viewer.lng, c.lat, c.lng),
      createdAtMs: c.createdAt.getTime(),
    }));

    withDist.sort((a, b) => {
      const dA = a.dist ?? Number.POSITIVE_INFINITY;
      const dB = b.dist ?? Number.POSITIVE_INFINITY;
      if (dA !== dB) return dA - dB;
      if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
      return b.id.localeCompare(a.id);
    });

    const startIdx = cursor
      ? Math.max(0, withDist.findIndex((item) => item.id === cursor) + 1)
      : 0;
    const slice = withDist.slice(startIdx, startIdx + limit + 1);
    const hasMore = slice.length > limit;
    const pageIds = (hasMore ? slice.slice(0, limit) : slice).map((s) => s.id);
    nextCursor = hasMore ? (pageIds[pageIds.length - 1] ?? null) : null;

    if (pageIds.length > 0) {
      const hydrated = await prisma.wastePost.findMany({
        where: { id: { in: pageIds } },
        select: feedSelect,
      });
      const byId = new Map(hydrated.map((p) => [p.id, p]));
      pageRows = pageIds
        .map((id) => byId.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
    }
  } else {
    const orderBy: Prisma.WastePostOrderByWithRelationInput[] =
      sort === "engaged"
        ? [
            { likeCount: "desc" },
            { commentCount: "desc" },
            { createdAt: "desc" },
            { id: "desc" },
          ]
        : sort === "weight"
          ? [
              { estimatedWeightKg: "desc" },
              { createdAt: "desc" },
              { id: "desc" },
            ]
          : [{ createdAt: "desc" }, { id: "desc" }];

    const rows = await prisma.wastePost.findMany({
      where,
      select: feedSelect,
      orderBy,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > limit;
    pageRows = hasMore ? rows.slice(0, limit) : rows;
    nextCursor = hasMore ? (pageRows[pageRows.length - 1]?.id ?? null) : null;
  }

  const sellerMap = new Map(pageRows.map((p) => [p.id, p.sellerId]));
  const relevantPostIds = pageRows
    .filter(
      (p) =>
        p.sellerId === viewer.userId ||
        p.assignedCollectorId === viewer.userId,
    )
    .map((p) => p.id);
  const [recentCommentsMap, totalCount, unreadChatMap] = await Promise.all([
    fetchRecentCommentsByPostIds(pageRows.map((p) => p.id), viewer, sellerMap),
    totalCountPromise,
    getUnreadChatCountsByPostIds(relevantPostIds, viewer.userId),
  ]);

  const posts = pageRows.map((post) =>
    serializeFeedPost(
      post,
      viewer,
      recentCommentsMap.get(post.id) ?? [],
      unreadChatMap,
    ),
  );

  return { posts, nextCursor, totalCount };
}

export async function getCommunityPostById(
  postId: string,
  viewer: CommunityViewer,
): Promise<CommunityPostItem> {
  const feedSelect = buildFeedPostSelect(viewer.userId);
  const post = await prisma.wastePost.findUnique({
    where: { id: postId },
    select: {
      ...feedSelect,
      isHidden: true,
    },
  });

  if (
    !post ||
    post.status === "CANCELLED" ||
    (post.isHidden && viewer.role !== "ADMIN" && post.sellerId !== viewer.userId)
  ) {
    throw new CommunityServiceError("NOT_FOUND", "Community post not found.", 404);
  }

  const relevantPostIds =
    post.sellerId === viewer.userId ||
    post.assignedCollectorId === viewer.userId
      ? [post.id]
      : [];

  const [recentCommentsMap, unreadChatMap] = await Promise.all([
    fetchRecentCommentsByPostIds(
      [post.id],
      viewer,
      new Map([[post.id, post.sellerId]]),
    ),
    getUnreadChatCountsByPostIds(relevantPostIds, viewer.userId),
  ]);

  return serializeFeedPost(
    post,
    viewer,
    recentCommentsMap.get(post.id) ?? [],
    unreadChatMap,
  );
}

export async function togglePostLike(params: {
  postId: string;
  viewer: CommunityViewer;
}): Promise<{ liked: boolean; likeCount: number }> {
  const { postId, viewer } = params;
  assertActiveAccount(viewer);

  return prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      select: { id: true, sellerId: true, status: true, isHidden: true, likeCount: true },
    });

    if (!post || post.status === "CANCELLED" || post.isHidden) {
      throw new CommunityServiceError("NOT_FOUND", "Post not found.", 404);
    }

    // Attempt delete first for clean toggle
    const removed = await tx.postLike.deleteMany({
      where: { postId, userId: viewer.userId },
    });

    if (removed.count > 0) {
      const updated = await tx.wastePost.update({
        where: { id: postId },
        data: {
          likeCount: Math.max(0, post.likeCount - removed.count),
        },
        select: { likeCount: true },
      });
      return { liked: false, likeCount: updated.likeCount };
    }

    // Create idempotently: handle P2002 race condition without double-incrementing
    try {
      await tx.postLike.create({
        data: { postId, userId: viewer.userId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const current = await tx.wastePost.findUniqueOrThrow({
          where: { id: postId },
          select: { likeCount: true },
        });
        return { liked: true, likeCount: current.likeCount };
      }
      throw error;
    }

    const updated = await tx.wastePost.update({
      where: { id: postId },
      data: { likeCount: { increment: 1 } },
      select: { likeCount: true },
    });

    await createNotificationRecord(tx, {
      userId: post.sellerId,
      type: "POST_LIKED",
      postId,
      actorId: viewer.userId,
    });

    return { liked: true, likeCount: updated.likeCount };
  });
}

export async function getPostLikes(params: {
  postId: string;
}): Promise<{ likes: CommunityPostLiker[] }> {
  const { postId } = params;

  const post = await prisma.wastePost.findUnique({
    where: { id: postId },
    select: { id: true, status: true, isHidden: true },
  });

  if (!post || post.status === "CANCELLED" || post.isHidden) {
    throw new CommunityServiceError("NOT_FOUND", "Post not found.", 404);
  }

  const rows = await prisma.postLike.findMany({
    where: { postId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      createdAt: true,
      user: {
        select: {
          id: true,
          fullName: true,
          avatarUrl: true,
          role: true,
          collector: {
            select: {
              businessName: true,
              verificationStatus: true,
            },
          },
        },
      },
    },
  });

  const likes: CommunityPostLiker[] = rows.map((row) => {
    const displayName = formatFeedDisplayName(row.user.fullName);
    const isVerifiedCollector =
      row.user.role === "COLLECTOR" &&
      row.user.collector?.verificationStatus === "VERIFIED";

    return {
      id: row.user.id,
      displayName,
      role: row.user.role,
      isVerifiedCollector,
      businessName: isVerifiedCollector
        ? (row.user.collector?.businessName ?? null)
        : null,
      initials: getAvatarInitials(displayName),
      avatarUrl: row.user.avatarUrl ?? null,
      avatarColor: getAvatarTone(row.user.id),
      likedAt: row.createdAt.toISOString(),
    };
  });

  return { likes };
}

export async function togglePostSave(params: {
  postId: string;
  viewer: CommunityViewer;
}): Promise<{ saved: boolean }> {
  const { postId, viewer } = params;
  assertActiveAccount(viewer);

  return prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      select: { id: true, status: true, isHidden: true },
    });
    if (!post || post.status === "CANCELLED" || post.isHidden) {
      throw new CommunityServiceError("NOT_FOUND", "Post not found.", 404);
    }

    const removed = await tx.postSave.deleteMany({
      where: { postId, userId: viewer.userId },
    });
    if (removed.count > 0) {
      return { saved: false };
    }

    try {
      await tx.postSave.create({
        data: { postId, userId: viewer.userId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { saved: true };
      }
      throw error;
    }

    return { saved: true };
  });
}

export async function getPostComments(params: {
  postId: string;
  viewer: CommunityViewer;
  cursor?: string;
  parentId?: string;
  sort?: CommentSort;
  limit?: number;
}): Promise<{ comments: CommunityCommentItem[]; nextCursor: string | null }> {
  const {
    postId,
    viewer,
    cursor,
    parentId,
    sort = "newest",
    limit = 20,
  } = params;

  const post = await prisma.wastePost.findUnique({
    where: { id: postId },
    select: { id: true, sellerId: true, status: true, isHidden: true },
  });

  if (
    !post ||
    post.status === "CANCELLED" ||
    (post.isHidden && viewer.role !== "ADMIN" && post.sellerId !== viewer.userId)
  ) {
    throw new CommunityServiceError("NOT_FOUND", "Post not found.", 404);
  }

  const orderBy: Prisma.PostCommentOrderByWithRelationInput[] =
    sort === "top"
      ? [{ likeCount: "desc" }, { createdAt: "desc" }, { id: "desc" }]
      : [{ createdAt: "desc" }, { id: "desc" }];

  const rows = await prisma.postComment.findMany({
    where: {
      postId,
      parentId: parentId ?? null,
      status: "VISIBLE",
    },
    select: feedCommentSelect,
    orderBy,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore
    ? (pageRows[pageRows.length - 1]?.id ?? null)
    : null;

  const topIds = pageRows.map((c) => c.id);

  // Batch-load 1-level replies when fetching top-level comments
  const replyRows =
    !parentId && topIds.length > 0
      ? await prisma.postComment.findMany({
          where: {
            postId,
            parentId: { in: topIds },
            status: "VISIBLE",
          },
          select: feedCommentSelect,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        })
      : [];

  const allCommentIds = [...topIds, ...replyRows.map((r) => r.id)];
  const viewerLikes =
    allCommentIds.length > 0
      ? await prisma.commentLike.findMany({
          where: {
            userId: viewer.userId,
            commentId: { in: allCommentIds },
          },
          select: { commentId: true },
        })
      : [];
  const viewerLikedSet = new Set(viewerLikes.map((l) => l.commentId));
  const nowMs = Date.now();

  const repliesByParent = new Map<string, CommunityCommentItem[]>();
  for (const reply of replyRows) {
    if (!reply.parentId) continue;
    const list = repliesByParent.get(reply.parentId) ?? [];
    list.push(
      serializeFeedComment(reply, viewer, post.sellerId, {
        viewerLikedIds: viewerLikedSet,
        nowMs,
      }),
    );
    repliesByParent.set(reply.parentId, list);
  }

  const comments = pageRows.map((row) => {
    const replies = repliesByParent.get(row.id) ?? [];
    return serializeFeedComment(row, viewer, post.sellerId, {
      viewerLikedIds: viewerLikedSet,
      replyCount: replies.length,
      replies: !parentId ? replies : undefined,
      nowMs,
    });
  });

  return { comments, nextCursor };
}

export async function createPostComment(params: {
  postId: string;
  viewer: CommunityViewer;
  body: string;
  parentId?: string;
}): Promise<{ comment: CommunityCommentItem; commentCount: number }> {
  const { postId, viewer, body, parentId } = params;
  assertCanComment(viewer);

  const moderated = validateCommentContent(body);
  if (!moderated.ok) {
    throw new CommunityServiceError(moderated.code, moderated.message, 400, {
      body: [moderated.message],
    });
  }

  const cleanBody = moderated.cleanBody;
  const normalizedIncoming = normalizeForSpamCheck(cleanBody);

  return prisma.$transaction(async (tx) => {
    const post = await tx.wastePost.findUnique({
      where: { id: postId },
      select: { id: true, sellerId: true, status: true, isHidden: true },
    });

    if (!post || post.status === "CANCELLED" || post.isHidden) {
      throw new CommunityServiceError("NOT_FOUND", "Post not found.", 404);
    }

    let parentAuthorId: string | null = null;
    if (parentId) {
      const parent = await tx.postComment.findUnique({
        where: { id: parentId },
        select: { id: true, postId: true, parentId: true, authorId: true, status: true },
      });
      if (!parent || parent.postId !== postId || parent.status !== "VISIBLE") {
        throw new CommunityServiceError(
          "NOT_FOUND",
          "Parent comment not found.",
          404,
        );
      }
      if (parent.parentId !== null) {
        throw new CommunityServiceError(
          "MAX_DEPTH_EXCEEDED",
          "Replies are limited to one level.",
          400,
        );
      }
      parentAuthorId = parent.authorId;
    }

    // Duplicate/rapid spam collapse check
    const spamCutoff = new Date(Date.now() - COMMENT_SPAM_WINDOW_MS);
    const recentComments = await tx.postComment.findMany({
      where: {
        postId,
        authorId: viewer.userId,
        createdAt: { gte: spamCutoff },
        status: "VISIBLE",
      },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { body: true },
    });

    const isDuplicate = recentComments.some(
      (c) => normalizeForSpamCheck(c.body) === normalizedIncoming,
    );
    if (isDuplicate) {
      throw new CommunityServiceError(
        "DUPLICATE_COMMENT",
        "You already posted this comment a moment ago.",
        429,
      );
    }

    const created = await tx.postComment.create({
      data: {
        postId,
        authorId: viewer.userId,
        parentId: parentId ?? null,
        body: cleanBody,
        status: "VISIBLE",
      },
      select: feedCommentSelect,
    });

    const updatedPost = await tx.wastePost.update({
      where: { id: postId },
      data: { commentCount: { increment: 1 } },
      select: { commentCount: true },
    });

    if (parentAuthorId) {
      await createNotificationRecord(tx, {
        userId: parentAuthorId,
        type: "COMMENT_REPLIED",
        postId,
        commentId: created.id,
        actorId: viewer.userId,
      });
    }

    if (!parentAuthorId || parentAuthorId !== post.sellerId) {
      await createNotificationRecord(tx, {
        userId: post.sellerId,
        type: "POST_COMMENTED",
        postId,
        commentId: created.id,
        actorId: viewer.userId,
      });
    }

    return {
      comment: serializeFeedComment(created, viewer, post.sellerId),
      commentCount: updatedPost.commentCount,
    };
  });
}

export async function editPostComment(params: {
  commentId: string;
  viewer: CommunityViewer;
  body: string;
}): Promise<CommunityCommentItem> {
  const { commentId, viewer, body } = params;
  assertCanComment(viewer);

  const moderated = validateCommentContent(body);
  if (!moderated.ok) {
    throw new CommunityServiceError(moderated.code, moderated.message, 400, {
      body: [moderated.message],
    });
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.postComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        postId: true,
        authorId: true,
        status: true,
        createdAt: true,
        post: { select: { sellerId: true } },
      },
    });

    if (!existing || existing.status !== "VISIBLE") {
      throw new CommunityServiceError("NOT_FOUND", "Comment not found.", 404);
    }

    if (existing.authorId !== viewer.userId) {
      throw new CommunityServiceError(
        "FORBIDDEN",
        "You can only edit your own comments.",
        403,
      );
    }

    if (Date.now() - existing.createdAt.getTime() > COMMENT_EDIT_WINDOW_MS) {
      throw new CommunityServiceError(
        "EDIT_WINDOW_EXPIRED",
        "Comments can only be edited within 10 minutes of posting.",
        400,
      );
    }

    const updated = await tx.postComment.update({
      where: { id: commentId },
      data: {
        body: moderated.cleanBody,
        editedAt: new Date(),
      },
      select: feedCommentSelect,
    });

    return serializeFeedComment(updated, viewer, existing.post.sellerId);
  });
}

export async function deletePostComment(params: {
  commentId: string;
  viewer: CommunityViewer;
}): Promise<{ commentId: string; postId: string; commentCount: number }> {
  const { commentId, viewer } = params;
  assertActiveAccount(viewer);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.postComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        postId: true,
        authorId: true,
        status: true,
        post: { select: { sellerId: true, commentCount: true } },
      },
    });

    if (!existing || existing.status !== "VISIBLE") {
      throw new CommunityServiceError("NOT_FOUND", "Comment not found.", 404);
    }

    const isAuthor = existing.authorId === viewer.userId;
    const isPostOwner = existing.post.sellerId === viewer.userId;
    const isAdmin = viewer.role === "ADMIN";

    if (!isAuthor && !isPostOwner && !isAdmin) {
      throw new CommunityServiceError(
        "FORBIDDEN",
        "You do not have permission to remove this comment.",
        403,
      );
    }

    const nextStatus = isAdmin && !isAuthor && !isPostOwner ? "HIDDEN" : "DELETED";

    // Conditional update prevents concurrent double-decrement
    const claimed = await tx.postComment.updateMany({
      where: { id: commentId, status: "VISIBLE" },
      data: { status: nextStatus },
    });

    if (claimed.count !== 1) {
      throw new CommunityServiceError(
        "NOT_FOUND",
        "Comment has already been removed.",
        404,
      );
    }

    // Also hide/delete visible replies if a parent comment is removed, decrementing accurately
    const childRemoved = await tx.postComment.updateMany({
      where: { parentId: commentId, status: "VISIBLE" },
      data: { status: nextStatus },
    });

    const totalRemoved = 1 + childRemoved.count;
    const updatedPost = await tx.wastePost.update({
      where: { id: existing.postId },
      data: {
        commentCount: Math.max(0, existing.post.commentCount - totalRemoved),
      },
      select: { commentCount: true },
    });

    if (isAdmin && !isAuthor) {
      await tx.adminAuditLog.create({
        data: {
          adminId: viewer.userId,
          action: "HIDE_COMMENT",
          targetType: "COMMENT",
          targetId: commentId,
          meta: { postId: existing.postId, childRemoved: childRemoved.count },
        },
      });
    }

    return {
      commentId,
      postId: existing.postId,
      commentCount: updatedPost.commentCount,
    };
  });
}

export async function toggleCommentLike(params: {
  commentId: string;
  viewer: CommunityViewer;
}): Promise<{ liked: boolean; likeCount: number }> {
  const { commentId, viewer } = params;
  assertActiveAccount(viewer);

  return prisma.$transaction(async (tx) => {
    const comment = await tx.postComment.findUnique({
      where: { id: commentId },
      select: { id: true, status: true, likeCount: true },
    });

    if (!comment || comment.status !== "VISIBLE") {
      throw new CommunityServiceError("NOT_FOUND", "Comment not found.", 404);
    }

    const removed = await tx.commentLike.deleteMany({
      where: { commentId, userId: viewer.userId },
    });

    if (removed.count > 0) {
      const updated = await tx.postComment.update({
        where: { id: commentId },
        data: { likeCount: Math.max(0, comment.likeCount - removed.count) },
        select: { likeCount: true },
      });
      return { liked: false, likeCount: updated.likeCount };
    }

    try {
      await tx.commentLike.create({
        data: { commentId, userId: viewer.userId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const current = await tx.postComment.findUniqueOrThrow({
          where: { id: commentId },
          select: { likeCount: true },
        });
        return { liked: true, likeCount: current.likeCount };
      }
      throw error;
    }

    const updated = await tx.postComment.update({
      where: { id: commentId },
      data: { likeCount: { increment: 1 } },
      select: { likeCount: true },
    });
    return { liked: true, likeCount: updated.likeCount };
  });
}

export async function createContentReport(params: {
  viewer: CommunityViewer;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  note?: string;
}) {
  const { viewer, targetType, targetId, reason, note } = params;
  assertActiveAccount(viewer);

  if (targetType === "POST") {
    const post = await prisma.wastePost.findUnique({
      where: { id: targetId },
      select: { id: true, sellerId: true },
    });
    if (!post) {
      throw new CommunityServiceError("NOT_FOUND", "Post not found.", 404);
    }
    if (post.sellerId === viewer.userId) {
      throw new CommunityServiceError(
        "INVALID_TARGET",
        "You cannot report your own post.",
        400,
      );
    }
  } else {
    const comment = await prisma.postComment.findUnique({
      where: { id: targetId },
      select: { id: true, authorId: true },
    });
    if (!comment) {
      throw new CommunityServiceError("NOT_FOUND", "Comment not found.", 404);
    }
    if (comment.authorId === viewer.userId) {
      throw new CommunityServiceError(
        "INVALID_TARGET",
        "You cannot report your own comment.",
        400,
      );
    }
  }

  const existingOpen = await prisma.contentReport.findFirst({
    where: {
      reporterId: viewer.userId,
      targetType,
      targetId,
      status: "OPEN",
    },
    select: { id: true },
  });

  if (existingOpen) {
    throw new CommunityServiceError(
      "ALREADY_REPORTED",
      "You already submitted a report for this item.",
      409,
    );
  }

  return prisma.contentReport.create({
    data: {
      targetType,
      targetId,
      reporterId: viewer.userId,
      reason,
      note: note || null,
      status: "OPEN",
    },
  });
}

export async function listUserNotifications(params: {
  userId: string;
  cursor?: string;
  limit?: number;
}): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
  nextCursor: string | null;
}> {
  const { userId, cursor, limit = 20 } = params;

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      include: {
        actor: { select: { fullName: true } },
        post: { select: { title: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    }),
    prisma.notification.count({
      where: { userId, readAt: null },
    }),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore
    ? (pageRows[pageRows.length - 1]?.id ?? null)
    : null;

  return {
    notifications: pageRows.map((n) => ({
      id: n.id,
      type: n.type,
      postId: n.postId,
      commentId: n.commentId,
      actorId: n.actorId,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
      actorDisplayName: n.actor ? formatFeedDisplayName(n.actor.fullName) : null,
      postTitle: n.post?.title ?? null,
    })),
    unreadCount,
    nextCursor,
  };
}

export async function markUserNotificationsRead(params: {
  userId: string;
  ids?: string[];
}): Promise<{ updatedCount: number }> {
  const { userId, ids } = params;
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
      ...(ids && ids.length > 0 ? { id: { in: ids } } : {}),
    },
    data: { readAt: new Date() },
  });
  return { updatedCount: result.count };
}

export async function getAdminContentReports(params: {
  status?: "ALL" | "OPEN" | "DISMISSED" | "ACTIONED";
  page?: number;
  limit?: number;
}): Promise<{
  reports: ContentReportItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}> {
  const { status = "ALL", page = 1, limit = 20 } = params;
  const where: Prisma.ContentReportWhereInput =
    status === "ALL" ? {} : { status };

  const [total, rows] = await Promise.all([
    prisma.contentReport.count({ where }),
    prisma.contentReport.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        reporter: {
          select: { id: true, fullName: true, role: true },
        },
      },
    }),
  ]);

  const postIds = rows
    .filter((r) => r.targetType === "POST")
    .map((r) => r.targetId);
  const commentIds = rows
    .filter((r) => r.targetType === "COMMENT")
    .map((r) => r.targetId);

  const [posts, comments] = await Promise.all([
    postIds.length > 0
      ? prisma.wastePost.findMany({
          where: { id: { in: postIds } },
          select: {
            id: true,
            title: true,
            isHidden: true,
            seller: { select: { id: true, fullName: true, isSuspended: true } },
          },
        })
      : Promise.resolve([]),
    commentIds.length > 0
      ? prisma.postComment.findMany({
          where: { id: { in: commentIds } },
          select: {
            id: true,
            postId: true,
            body: true,
            status: true,
            author: { select: { id: true, fullName: true, isSuspended: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const postMap = new Map(posts.map((p) => [p.id, p]));
  const commentMap = new Map(comments.map((c) => [c.id, c]));

  const reports: ContentReportItem[] = rows.map((r) => {
    if (r.targetType === "POST") {
      const p = postMap.get(r.targetId);
      return {
        id: r.id,
        targetType: r.targetType,
        targetId: r.targetId,
        reason: r.reason,
        note: r.note,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        reporter: r.reporter,
        targetPreview: p
          ? {
              exists: true,
              postId: p.id,
              titleOrSnippet: p.title,
              authorId: p.seller.id,
              authorName: p.seller.fullName,
              authorSuspended: p.seller.isSuspended,
              isHidden: p.isHidden,
            }
          : {
              exists: false,
              postId: null,
              titleOrSnippet: "[Deleted listing]",
              authorId: null,
              authorName: null,
              authorSuspended: false,
              isHidden: true,
            },
      };
    }

    const c = commentMap.get(r.targetId);
    return {
      id: r.id,
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      note: r.note,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      reporter: r.reporter,
      targetPreview: c
        ? {
            exists: true,
            postId: c.postId,
            titleOrSnippet: c.body,
            authorId: c.author.id,
            authorName: c.author.fullName,
            authorSuspended: c.author.isSuspended,
            isHidden: c.status !== "VISIBLE",
          }
        : {
            exists: false,
            postId: null,
            titleOrSnippet: "[Deleted comment]",
            authorId: null,
            authorName: null,
            authorSuspended: false,
            isHidden: true,
          },
    };
  });

  return {
    reports,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function handleAdminReportAction(params: {
  adminId: string;
  reportId: string;
  action: "DISMISS" | "HIDE_CONTENT" | "WARN_USER" | "SUSPEND_USER";
  note?: string;
  commentBanHours?: number;
}) {
  const { adminId, reportId, action, note, commentBanHours } = params;

  return prisma.$transaction(async (tx) => {
    const report = await tx.contentReport.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      throw new CommunityServiceError("NOT_FOUND", "Report not found.", 404);
    }

    let targetAuthorId: string | null = null;
    let relatedPostId: string | null = null;

    if (report.targetType === "POST") {
      const post = await tx.wastePost.findUnique({
        where: { id: report.targetId },
        select: { id: true, sellerId: true },
      });
      if (post) {
        targetAuthorId = post.sellerId;
        relatedPostId = post.id;
        if (action === "HIDE_CONTENT" || action === "SUSPEND_USER") {
          await tx.wastePost.update({
            where: { id: post.id },
            data: { isHidden: true },
          });
        }
      }
    } else {
      const comment = await tx.postComment.findUnique({
        where: { id: report.targetId },
        select: {
          id: true,
          postId: true,
          authorId: true,
          status: true,
          post: { select: { commentCount: true } },
        },
      });
      if (comment) {
        targetAuthorId = comment.authorId;
        relatedPostId = comment.postId;
        if (
          (action === "HIDE_CONTENT" || action === "SUSPEND_USER") &&
          comment.status === "VISIBLE"
        ) {
          const claimed = await tx.postComment.updateMany({
            where: { id: comment.id, status: "VISIBLE" },
            data: { status: "HIDDEN" },
          });
          if (claimed.count === 1) {
            const childHidden = await tx.postComment.updateMany({
              where: { parentId: comment.id, status: "VISIBLE" },
              data: { status: "HIDDEN" },
            });
            await tx.wastePost.update({
              where: { id: comment.postId },
              data: {
                commentCount: Math.max(
                  0,
                  comment.post.commentCount - (1 + childHidden.count),
                ),
              },
            });
          }
        }
      }
    }

    if (targetAuthorId && action === "WARN_USER") {
      if (commentBanHours && commentBanHours > 0) {
        await tx.user.update({
          where: { id: targetAuthorId },
          data: {
            commentBannedUntil: new Date(
              Date.now() + commentBanHours * 3600 * 1000,
            ),
          },
        });
      }
      await createNotificationRecord(tx, {
        userId: targetAuthorId,
        type: "MODERATION_WARNING",
        postId: relatedPostId,
        actorId: adminId,
      });
    }

    if (targetAuthorId && action === "SUSPEND_USER") {
      await tx.user.update({
        where: { id: targetAuthorId },
        data: { isSuspended: true },
      });
    }

    const updatedReport = await tx.contentReport.update({
      where: { id: reportId },
      data: {
        status: action === "DISMISS" ? "DISMISSED" : "ACTIONED",
      },
    });

    await tx.adminAuditLog.create({
      data: {
        adminId,
        action: `REPORT_${action}`,
        targetType: report.targetType,
        targetId: report.targetId,
        meta: {
          reportId,
          targetAuthorId,
          note: note ?? null,
          commentBanHours: commentBanHours ?? null,
        },
      },
    });

    return updatedReport;
  });
}

export async function updateUserModerationStatus(params: {
  adminId: string;
  userId: string;
  isSuspended?: boolean;
  commentBanHours?: number | null;
  reason?: string;
}) {
  const { adminId, userId, isSuspended, commentBanHours, reason } = params;

  if (adminId === userId && isSuspended === true) {
    throw new CommunityServiceError(
      "FORBIDDEN",
      "You cannot suspend your own admin account.",
      400,
    );
  }

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isSuspended: true, commentBannedUntil: true },
    });

    if (!target) {
      throw new CommunityServiceError("NOT_FOUND", "User not found.", 404);
    }

    const data: Prisma.UserUpdateInput = {};
    if (typeof isSuspended === "boolean") {
      data.isSuspended = isSuspended;
    }
    if (commentBanHours !== undefined) {
      data.commentBannedUntil =
        commentBanHours === null || commentBanHours === 0
          ? null
          : new Date(Date.now() + commentBanHours * 3600 * 1000);
    }

    const updated = await tx.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        isSuspended: true,
        commentBannedUntil: true,
      },
    });

    await tx.adminAuditLog.create({
      data: {
        adminId,
        action:
          isSuspended === true
            ? "SUSPEND_USER"
            : isSuspended === false
              ? "UNSUSPEND_USER"
              : "UPDATE_COMMENT_BAN",
        targetType: "USER",
        targetId: userId,
        meta: {
          isSuspended: updated.isSuspended,
          commentBannedUntil: updated.commentBannedUntil?.toISOString() ?? null,
          reason: reason ?? null,
        },
      },
    });

    return {
      ...updated,
      commentBannedUntil: updated.commentBannedUntil?.toISOString() ?? null,
    };
  });
}
