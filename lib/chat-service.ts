import { Prisma, type BidStatus, type PostStatus, type UserRole } from "@prisma/client";
import { errorResponse } from "@/lib/api-response";
import {
  formatFeedDisplayName,
  getAvatarInitials,
  getAvatarTone,
} from "@/lib/community-config";
import { validateChatMessageContent } from "@/lib/community-moderation";
import { createNotificationRecord } from "@/lib/community-service";
import { prisma } from "@/lib/db";
import { sendPushToUser } from "@/lib/push-notifications";
import { checkRateLimit } from "@/lib/rate-limit";
import { publishRealtimeEvent } from "@/lib/realtime-bus";
import type {
  BidChatMessageItem,
  BidChatParticipant,
  BidChatThreadContext,
  ChatThreadSummary,
} from "@/types/chat";

import { BID_CHAT_MAX_LENGTH } from "@/lib/chat-constants";
export { BID_CHAT_MAX_LENGTH };

export class ChatServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function toChatErrorResponse(error: unknown) {
  if (error instanceof ChatServiceError) {
    return errorResponse(error.code, error.message, error.status, error.fieldErrors);
  }
  return null;
}

export function computeBidChatPermissions(params: {
  postStatus: PostStatus;
  postIsHidden: boolean;
  bidStatus: BidStatus;
  viewerIsSuspended?: boolean;
}): { canSend: boolean; readOnlyReason: string | null } {
  const { postStatus, postIsHidden, bidStatus, viewerIsSuspended } = params;

  if (viewerIsSuspended) {
    return {
      canSend: false,
      readOnlyReason: "Your account is currently suspended in read-only mode.",
    };
  }
  if (postIsHidden) {
    return {
      canSend: false,
      readOnlyReason: "This listing is currently unavailable.",
    };
  }
  if (postStatus === "OPEN" && bidStatus === "PENDING") {
    return { canSend: true, readOnlyReason: null };
  }
  if (
    (postStatus === "BID_ACCEPTED" || postStatus === "PICKUP_IN_PROGRESS") &&
    bidStatus === "ACCEPTED"
  ) {
    return { canSend: true, readOnlyReason: null };
  }
  if (bidStatus === "REJECTED") {
    return {
      canSend: false,
      readOnlyReason: "Another offer was accepted for this listing.",
    };
  }
  if (bidStatus === "WITHDRAWN") {
    return {
      canSend: false,
      readOnlyReason: "This offer was withdrawn.",
    };
  }
  if (postStatus === "CANCELLED") {
    return {
      canSend: false,
      readOnlyReason: "This listing was cancelled.",
    };
  }
  if (postStatus === "COMPLETED") {
    return {
      canSend: false,
      readOnlyReason: "Pickup completed — conversation archived.",
    };
  }
  return {
    canSend: false,
    readOnlyReason: "This conversation is closed.",
  };
}

const chatBidInclude = {
  recycler: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      avatarUrl: true,
      role: true,
      ratingAvg: true,
      ratingCount: true,
      recycler: {
        select: {
          businessName: true,
          verificationStatus: true,
        },
      },
    },
  },
  post: {
    select: {
      id: true,
      sellerId: true,
      title: true,
      category: true,
      estimatedWeightKg: true,
      area: true,
      address: true,
      pickupWindow: true,
      photos: true,
      status: true,
      isHidden: true,
      seller: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          avatarUrl: true,
          role: true,
          ratingAvg: true,
          ratingCount: true,
        },
      },
    },
  },
} satisfies Prisma.BidInclude;

type ChatBidRecord = Prisma.BidGetPayload<{ include: typeof chatBidInclude }>;

function buildCounterpartSummary(
  bid: ChatBidRecord,
  viewerIsSeller: boolean,
): BidChatParticipant {
  const contactUnlocked = bid.status === "ACCEPTED";

  if (viewerIsSeller) {
    const u = bid.recycler;
    const isVerified = u.recycler?.verificationStatus === "VERIFIED";
    const businessName = u.recycler?.businessName ?? null;
    const displayName = businessName || formatFeedDisplayName(u.fullName);
    return {
      id: u.id,
      displayName,
      businessName,
      role: u.role,
      isVerified,
      ratingAvg: u.ratingAvg,
      ratingCount: u.ratingCount,
      initials: getAvatarInitials(displayName),
      avatarUrl: u.avatarUrl ?? null,
      avatarColor: getAvatarTone(u.id),
      phone: contactUnlocked ? u.phone : "",
    };
  }

  const s = bid.post.seller;
  const displayName = formatFeedDisplayName(s.fullName);
  return {
    id: s.id,
    displayName,
    businessName: null,
    role: s.role,
    isVerified: false,
    ratingAvg: s.ratingAvg,
    ratingCount: s.ratingCount,
    initials: getAvatarInitials(displayName),
    avatarUrl: s.avatarUrl ?? null,
    avatarColor: getAvatarTone(s.id),
    phone: contactUnlocked ? s.phone : "",
  };
}

function assertParticipant(bid: ChatBidRecord, viewerId: string) {
  const isSeller = bid.post.sellerId === viewerId;
  const isRecycler = bid.recyclerId === viewerId;
  if (!isSeller && !isRecycler) {
    throw new ChatServiceError(
      "FORBIDDEN",
      "You do not have access to this bid conversation.",
      403,
    );
  }
  return { isSeller, isRecycler };
}

export async function getUnreadChatCountsByBidIds(
  bidIds: string[],
  viewerId: string,
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (bidIds.length === 0) return map;

  const groups = await prisma.bidMessage.groupBy({
    by: ["bidId"],
    where: {
      bidId: { in: bidIds },
      senderId: { not: viewerId },
      kind: "TEXT",
      readAt: null,
    },
    _count: { _all: true },
  });

  for (const row of groups) {
    map.set(row.bidId, row._count._all);
  }
  return map;
}

export async function recordBidSystemEvent(
  tx: Prisma.TransactionClient,
  params: {
    bidId: string;
    senderId: string;
    body: string;
  },
) {
  await tx.bidMessage.create({
    data: {
      bidId: params.bidId,
      senderId: params.senderId,
      body: params.body,
      kind: "SYSTEM",
      readAt: new Date(),
    },
  });
}

export async function listUserChatThreads(viewer: {
  userId: string;
  role: UserRole;
  isSuspended?: boolean;
}): Promise<{ threads: ChatThreadSummary[]; totalUnreadCount: number }> {
  const where: Prisma.BidWhereInput =
    viewer.role === "HOUSEHOLD"
      ? {
          post: { sellerId: viewer.userId, isHidden: false },
          OR: [
            { status: { not: "WITHDRAWN" } },
            { messages: { some: {} } },
          ],
        }
      : {
          recyclerId: viewer.userId,
          post: { isHidden: false },
        };

  const bids = await prisma.bid.findMany({
    where,
    include: chatBidInclude,
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  if (bids.length === 0) {
    return { threads: [], totalUnreadCount: 0 };
  }

  const bidIds = bids.map((b) => b.id);

  const [unreadGroups, latestRows] = await Promise.all([
    prisma.bidMessage.groupBy({
      by: ["bidId"],
      where: {
        bidId: { in: bidIds },
        senderId: { not: viewer.userId },
        kind: "TEXT",
        readAt: null,
      },
      _count: { _all: true },
    }),
    prisma.$queryRaw<
      Array<{
        id: string;
        bidId: string;
        senderId: string;
        body: string;
        kind: "TEXT" | "SYSTEM";
        readAt: Date | null;
        createdAt: Date;
      }>
    >`
      SELECT id, "bidId", "senderId", body, kind, "readAt", "createdAt"
      FROM (
        SELECT
          id,
          "bidId",
          "senderId",
          body,
          kind,
          "readAt",
          "createdAt",
          ROW_NUMBER() OVER (PARTITION BY "bidId" ORDER BY "createdAt" DESC, id DESC) AS rn
        FROM "BidMessage"
        WHERE "bidId" IN (${Prisma.join(bidIds)})
      ) ranked
      WHERE rn = 1
    `,
  ]);

  const unreadMap = new Map<string, number>();
  for (const row of unreadGroups) {
    unreadMap.set(row.bidId, row._count._all);
  }

  const latestMap = new Map<string, (typeof latestRows)[number]>();
  for (const row of latestRows) {
    latestMap.set(row.bidId, row);
  }

  let totalUnreadCount = 0;

  const threads: ChatThreadSummary[] = bids.map((bid) => {
    const viewerIsSeller = bid.post.sellerId === viewer.userId;
    const unreadCount = unreadMap.get(bid.id) ?? 0;
    totalUnreadCount += unreadCount;
    const last = latestMap.get(bid.id) ?? null;
    const perms = computeBidChatPermissions({
      postStatus: bid.post.status,
      postIsHidden: bid.post.isHidden,
      bidStatus: bid.status,
      viewerIsSuspended: viewer.isSuspended,
    });

    const updatedAtIso = last
      ? new Date(last.createdAt).toISOString()
      : bid.updatedAt.toISOString();

    return {
      bidId: bid.id,
      postId: bid.post.id,
      bidStatus: bid.status,
      postStatus: bid.post.status,
      pricePerKg: bid.pricePerKg,
      estimatedTotalBdt: bid.estimatedTotalBdt,
      pickupEta: bid.pickupEta,
      canSend: perms.canSend,
      unreadCount,
      updatedAt: updatedAtIso,
      post: {
        id: bid.post.id,
        title: bid.post.title,
        category: bid.post.category,
        estimatedWeightKg: bid.post.estimatedWeightKg,
        area: bid.post.area,
        photo: bid.post.photos[0] ?? null,
      },
      counterpart: buildCounterpartSummary(bid, viewerIsSeller),
      lastMessage: last
        ? {
            id: last.id,
            body: last.body,
            kind: last.kind,
            senderId: last.senderId,
            createdAt: new Date(last.createdAt).toISOString(),
            readAt: last.readAt ? new Date(last.readAt).toISOString() : null,
          }
        : null,
    };
  });

  threads.sort((a, b) => {
    if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
    if (b.unreadCount > 0 && a.unreadCount === 0) return 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  return { threads, totalUnreadCount };
}

export async function getBidChatMessages(params: {
  bidId: string;
  viewer: { userId: string; isSuspended?: boolean };
  limit?: number;
}): Promise<{
  thread: BidChatThreadContext;
  messages: BidChatMessageItem[];
}> {
  const { bidId, viewer, limit = 100 } = params;

  const bid = await prisma.bid.findUnique({
    where: { id: bidId },
    include: chatBidInclude,
  });

  if (!bid) {
    throw new ChatServiceError("NOT_FOUND", "Bid conversation not found.", 404);
  }

  const { isSeller } = assertParticipant(bid, viewer.userId);
  const perms = computeBidChatPermissions({
    postStatus: bid.post.status,
    postIsHidden: bid.post.isHidden,
    bidStatus: bid.status,
    viewerIsSuspended: viewer.isSuspended,
  });

  const contactSharingUnlocked = bid.status === "ACCEPTED";
  const counterpart = buildCounterpartSummary(bid, isSeller);

  const rows = await prisma.bidMessage.findMany({
    where: { bidId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.max(1, Math.min(200, limit)),
    include: {
      sender: {
        select: {
          id: true,
          fullName: true,
          recycler: { select: { businessName: true } },
        },
      },
    },
  });

  rows.reverse();

  const messages: BidChatMessageItem[] = rows.map((row) => {
    const isMine = row.senderId === viewer.userId;
    const senderName =
      row.senderId === bid.recyclerId
        ? bid.recycler.recycler?.businessName ||
          formatFeedDisplayName(row.sender.fullName)
        : formatFeedDisplayName(row.sender.fullName);

    return {
      id: row.id,
      bidId: row.bidId,
      senderId: row.senderId,
      body: row.body,
      kind: row.kind,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      isMine,
      senderName,
    };
  });

  const thread: BidChatThreadContext = {
    bidId: bid.id,
    postId: bid.post.id,
    bidStatus: bid.status,
    postStatus: bid.post.status,
    pricePerKg: bid.pricePerKg,
    estimatedTotalBdt: bid.estimatedTotalBdt,
    pickupEta: bid.pickupEta,
    bidNote: bid.note,
    canSend: perms.canSend,
    readOnlyReason: perms.readOnlyReason,
    contactSharingUnlocked,
    viewerIsSeller: isSeller,
    post: {
      id: bid.post.id,
      title: bid.post.title,
      category: bid.post.category,
      estimatedWeightKg: bid.post.estimatedWeightKg,
      area: bid.post.area,
      address: isSeller || contactSharingUnlocked ? bid.post.address : bid.post.area,
      pickupWindow: bid.post.pickupWindow,
      photo: bid.post.photos[0] ?? null,
    },
    counterpart,
  };

  return { thread, messages };
}

export async function sendBidChatMessage(params: {
  bidId: string;
  viewer: { userId: string; fullName: string; isSuspended?: boolean };
  body: string;
}): Promise<{ message: BidChatMessageItem }> {
  const { bidId, viewer, body } = params;

  const rate = await checkRateLimit({
    key: `bid-chat:${viewer.userId}:${bidId}`,
    limit: 25,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    throw new ChatServiceError(
      "RATE_LIMITED",
      "You are sending messages too quickly. Please pause a moment.",
      429,
    );
  }

  const bid = await prisma.bid.findUnique({
    where: { id: bidId },
    include: chatBidInclude,
  });

  if (!bid) {
    throw new ChatServiceError("NOT_FOUND", "Bid conversation not found.", 404);
  }

  const { isSeller } = assertParticipant(bid, viewer.userId);
  const perms = computeBidChatPermissions({
    postStatus: bid.post.status,
    postIsHidden: bid.post.isHidden,
    bidStatus: bid.status,
    viewerIsSuspended: viewer.isSuspended,
  });

  if (!perms.canSend) {
    throw new ChatServiceError(
      "CHAT_READ_ONLY",
      perms.readOnlyReason ?? "This conversation is closed.",
      400,
    );
  }

  const allowContactDetails = bid.status === "ACCEPTED";
  const moderated = validateChatMessageContent(body, allowContactDetails);
  if (!moderated.ok) {
    throw new ChatServiceError(moderated.code, moderated.message, 400, {
      body: [moderated.message],
    });
  }

  if (moderated.cleanBody.length === 0) {
    throw new ChatServiceError("EMPTY_MESSAGE", "Write a message first.", 400, {
      body: ["Message cannot be empty."],
    });
  }

  if (moderated.cleanBody.length > BID_CHAT_MAX_LENGTH) {
    throw new ChatServiceError(
      "MESSAGE_TOO_LONG",
      `Message must be ${BID_CHAT_MAX_LENGTH} characters or less.`,
      400,
      { body: [`Message must be ${BID_CHAT_MAX_LENGTH} characters or less.`] },
    );
  }

  const recipientId = isSeller ? bid.recyclerId : bid.post.sellerId;

  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.bidMessage.create({
      data: {
        bidId,
        senderId: viewer.userId,
        body: moderated.cleanBody,
        kind: "TEXT",
      },
    });

    await createNotificationRecord(tx, {
      userId: recipientId,
      type: "NEW_BID_MESSAGE",
      postId: bid.post.id,
      bidId: bid.id,
      actorId: viewer.userId,
    });

    return msg;
  });

  const senderDisplayName = isSeller
    ? formatFeedDisplayName(viewer.fullName)
    : bid.recycler.recycler?.businessName || formatFeedDisplayName(viewer.fullName);

  publishRealtimeEvent({
    type: "marketplace:bid_message",
    payload: {
      bidId: bid.id,
      postId: bid.post.id,
      senderId: viewer.userId,
      recipientId,
      messageId: created.id,
    },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: recipientId },
  });

  const snippet =
    moderated.cleanBody.length > 90
      ? `${moderated.cleanBody.slice(0, 87)}...`
      : moderated.cleanBody;

  void sendPushToUser({
    userId: recipientId,
    title: `${senderDisplayName} · ${bid.post.title}`,
    body: snippet,
    url: isSeller
      ? `/dashboard/recycler?tab=bids&chatBidId=${bid.id}`
      : `/dashboard/household/posts/${bid.post.id}?chatBidId=${bid.id}`,
    data: {
      type: "NEW_BID_MESSAGE",
      postId: bid.post.id,
      bidId: bid.id,
    },
  });

  return {
    message: {
      id: created.id,
      bidId: created.bidId,
      senderId: created.senderId,
      body: created.body,
      kind: created.kind,
      readAt: null,
      createdAt: created.createdAt.toISOString(),
      isMine: true,
      senderName: senderDisplayName,
    },
  };
}

export async function markBidChatMessagesRead(params: {
  bidId: string;
  viewerId: string;
}): Promise<{ updatedCount: number }> {
  const { bidId, viewerId } = params;

  const bid = await prisma.bid.findUnique({
    where: { id: bidId },
    select: {
      id: true,
      postId: true,
      recyclerId: true,
      post: { select: { sellerId: true } },
    },
  });

  if (!bid) {
    throw new ChatServiceError("NOT_FOUND", "Bid conversation not found.", 404);
  }

  const isSeller = bid.post.sellerId === viewerId;
  const isRecycler = bid.recyclerId === viewerId;
  if (!isSeller && !isRecycler) {
    throw new ChatServiceError(
      "FORBIDDEN",
      "You do not have access to this bid conversation.",
      403,
    );
  }

  const now = new Date();
  const [msgResult] = await Promise.all([
    prisma.bidMessage.updateMany({
      where: {
        bidId,
        senderId: { not: viewerId },
        readAt: null,
      },
      data: { readAt: now },
    }),
    prisma.notification.updateMany({
      where: {
        userId: viewerId,
        bidId,
        type: "NEW_BID_MESSAGE",
        readAt: null,
      },
      data: { readAt: now },
    }),
  ]);

  const recipientId = isSeller ? bid.recyclerId : bid.post.sellerId;
  if (msgResult.count > 0) {
    publishRealtimeEvent({
      type: "marketplace:bid_messages_read",
      payload: {
        bidId: bid.id,
        postId: bid.postId,
        readerId: viewerId,
        recipientId,
      },
    });
  }

  return { updatedCount: msgResult.count };
}
