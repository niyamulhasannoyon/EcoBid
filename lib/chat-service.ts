import { Prisma, type PostStatus, type UserRole } from "@prisma/client";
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
  ChatThreadSummary,
  PickupChatMessageItem,
  PickupChatParticipant,
  PickupChatThreadContext,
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
    return errorResponse(
      error.code,
      error.message,
      error.status,
      error.fieldErrors,
    );
  }
  return null;
}

export function computePickupChatPermissions(params: {
  postStatus: PostStatus;
  postIsHidden: boolean;
  hasAssignedCollector: boolean;
  viewerIsSuspended?: boolean;
}): { canSend: boolean; readOnlyReason: string | null } {
  const {
    postStatus,
    postIsHidden,
    hasAssignedCollector,
    viewerIsSuspended,
  } = params;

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
  if (!hasAssignedCollector) {
    return {
      canSend: false,
      readOnlyReason: "Chat unlocks once a collector is assigned to this pickup.",
    };
  }
  if (
    postStatus === "COLLECTOR_ASSIGNED" ||
    postStatus === "PICKUP_IN_PROGRESS"
  ) {
    return { canSend: true, readOnlyReason: null };
  }
  if (postStatus === "CANCELLED") {
    return {
      canSend: false,
      readOnlyReason: "This listing was cancelled.",
    };
  }
  if (
    postStatus === "COLLECTED" ||
    postStatus === "RECEIVED_AT_HUB" ||
    postStatus === "COMPLETED"
  ) {
    return {
      canSend: false,
      readOnlyReason: "Pickup collected — conversation archived.",
    };
  }
  return {
    canSend: false,
    readOnlyReason: "This conversation is closed.",
  };
}

const chatPostInclude = {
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
  assignedCollector: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      avatarUrl: true,
      role: true,
      ratingAvg: true,
      ratingCount: true,
      collector: {
        select: {
          businessName: true,
          verificationStatus: true,
        },
      },
    },
  },
} satisfies Prisma.WastePostInclude;

type ChatPostRecord = Prisma.WastePostGetPayload<{
  include: typeof chatPostInclude;
}>;

function toParticipant(
  user: {
    id: string;
    fullName: string;
    phone: string;
    avatarUrl: string | null;
    role: UserRole;
    ratingAvg: number;
    ratingCount: number;
    collector?: {
      businessName: string;
      verificationStatus: string;
    } | null;
  },
  contactSharingUnlocked: boolean,
): PickupChatParticipant {
  const displayName = formatFeedDisplayName(user.fullName);
  return {
    id: user.id,
    displayName,
    businessName: user.collector?.businessName ?? null,
    role: user.role,
    isVerified:
      user.role === "COLLECTOR" &&
      user.collector?.verificationStatus === "VERIFIED",
    ratingAvg: user.ratingAvg,
    ratingCount: user.ratingCount,
    initials: getAvatarInitials(displayName),
    avatarUrl: user.avatarUrl ?? null,
    avatarColor: getAvatarTone(user.id),
    phone: contactSharingUnlocked ? user.phone : "",
  };
}

function serializeMessage(
  msg: {
    id: string;
    postId: string;
    senderId: string;
    body: string;
    kind: "TEXT" | "SYSTEM";
    readAt: Date | null;
    createdAt: Date;
    sender: {
      fullName: string;
    };
  },
  viewerId: string,
): PickupChatMessageItem {
  return {
    id: msg.id,
    postId: msg.postId,
    senderId: msg.senderId,
    body: msg.body,
    kind: msg.kind,
    readAt: msg.readAt ? msg.readAt.toISOString() : null,
    createdAt: msg.createdAt.toISOString(),
    isMine: msg.senderId === viewerId,
    senderName: formatFeedDisplayName(msg.sender.fullName),
  };
}

async function loadAuthorizedChatPost(
  postId: string,
  viewerId: string,
): Promise<{
  post: ChatPostRecord;
  viewerIsSeller: boolean;
  counterpartId: string;
}> {
  const post = await prisma.wastePost.findUnique({
    where: { id: postId },
    include: chatPostInclude,
  });

  if (!post) {
    throw new ChatServiceError("NOT_FOUND", "Pickup not found.", 404);
  }

  const isSeller = post.sellerId === viewerId;
  const isAssignedCollector = post.assignedCollectorId === viewerId;
  if (!isSeller && !isAssignedCollector) {
    throw new ChatServiceError(
      "FORBIDDEN",
      "You do not have access to this pickup conversation.",
      403,
    );
  }

  if (!post.assignedCollectorId || !post.assignedCollector) {
    throw new ChatServiceError(
      "NO_COLLECTOR",
      "No collector is assigned to this pickup yet.",
      400,
    );
  }

  return {
    post,
    viewerIsSeller: isSeller,
    counterpartId: isSeller ? post.assignedCollectorId : post.sellerId,
  };
}

export async function getUnreadChatCountsByPostIds(
  postIds: string[],
  viewerId: string,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (postIds.length === 0) return counts;

  const grouped = await prisma.pickupMessage.groupBy({
    by: ["postId"],
    where: {
      postId: { in: postIds },
      senderId: { not: viewerId },
      readAt: null,
    },
    _count: { _all: true },
  });

  for (const row of grouped) {
    counts.set(row.postId, row._count._all);
  }
  return counts;
}

export async function recordPickupSystemEvent(
  tx: Prisma.TransactionClient,
  params: {
    postId: string;
    senderId: string;
    body: string;
  },
) {
  return tx.pickupMessage.create({
    data: {
      postId: params.postId,
      senderId: params.senderId,
      body: params.body,
      kind: "SYSTEM",
    },
  });
}

export async function listUserChatThreads(viewer: {
  userId: string;
  role: UserRole;
  isSuspended?: boolean;
}): Promise<{ threads: ChatThreadSummary[]; totalUnread: number }> {
  const posts = await prisma.wastePost.findMany({
    where: {
      isHidden: false,
      assignedCollectorId: { not: null },
      OR: [
        { sellerId: viewer.userId },
        { assignedCollectorId: viewer.userId },
      ],
    },
    include: {
      ...chatPostInclude,
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          body: true,
          kind: true,
          senderId: true,
          createdAt: true,
          readAt: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 80,
  });

  if (posts.length === 0) {
    return { threads: [], totalUnread: 0 };
  }

  const unreadMap = await getUnreadChatCountsByPostIds(
    posts.map((p) => p.id),
    viewer.userId,
  );

  const threads: ChatThreadSummary[] = posts
    .filter((p) => p.assignedCollector !== null)
    .map((post) => {
      const viewerIsSeller = post.sellerId === viewer.userId;
      const counterpartUser = viewerIsSeller
        ? post.assignedCollector!
        : post.seller;
      const permissions = computePickupChatPermissions({
        postStatus: post.status,
        postIsHidden: post.isHidden,
        hasAssignedCollector: Boolean(post.assignedCollectorId),
        viewerIsSuspended: viewer.isSuspended,
      });
      const last = post.messages[0] ?? null;
      const unreadCount = unreadMap.get(post.id) ?? 0;

      return {
        postId: post.id,
        postStatus: post.status,
        canSend: permissions.canSend,
        unreadCount,
        updatedAt: (last?.createdAt ?? post.updatedAt).toISOString(),
        post: {
          id: post.id,
          title: post.title,
          category: post.category,
          estimatedWeightKg: post.estimatedWeightKg,
          area: post.area,
          photo: post.photos[0] ?? null,
        },
        counterpart: toParticipant(counterpartUser, true),
        lastMessage: last
          ? {
              id: last.id,
              body: last.body,
              kind: last.kind,
              senderId: last.senderId,
              createdAt: last.createdAt.toISOString(),
              readAt: last.readAt ? last.readAt.toISOString() : null,
            }
          : null,
      };
    });

  threads.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  const totalUnread = threads.reduce((sum, t) => sum + t.unreadCount, 0);
  return { threads, totalUnread };
}

export async function getPickupChatMessages(params: {
  postId: string;
  viewer: { userId: string; isSuspended?: boolean };
  markRead?: boolean;
}): Promise<{
  thread: PickupChatThreadContext;
  messages: PickupChatMessageItem[];
}> {
  const { postId, viewer, markRead = true } = params;
  const { post, viewerIsSeller, counterpartId } = await loadAuthorizedChatPost(
    postId,
    viewer.userId,
  );

  if (markRead) {
    const readResult = await prisma.pickupMessage.updateMany({
      where: {
        postId,
        senderId: { not: viewer.userId },
        readAt: null,
      },
      data: { readAt: new Date() },
    });

    if (readResult.count > 0) {
      publishRealtimeEvent({
        type: "marketplace:pickup_messages_read",
        payload: {
          postId,
          readerId: viewer.userId,
          recipientId: counterpartId,
        },
      });
    }
  }

  const rows = await prisma.pickupMessage.findMany({
    where: { postId },
    include: {
      sender: { select: { fullName: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 150,
  });

  const permissions = computePickupChatPermissions({
    postStatus: post.status,
    postIsHidden: post.isHidden,
    hasAssignedCollector: Boolean(post.assignedCollectorId),
    viewerIsSuspended: viewer.isSuspended,
  });

  const counterpartUser = viewerIsSeller
    ? post.assignedCollector!
    : post.seller;

  return {
    thread: {
      postId: post.id,
      postStatus: post.status,
      canSend: permissions.canSend,
      readOnlyReason: permissions.readOnlyReason,
      contactSharingUnlocked: true,
      viewerIsSeller,
      post: {
        id: post.id,
        title: post.title,
        category: post.category,
        estimatedWeightKg: post.estimatedWeightKg,
        area: post.area,
        address: post.address,
        pickupWindow: post.pickupWindow,
        photo: post.photos[0] ?? null,
      },
      counterpart: toParticipant(counterpartUser, true),
    },
    messages: rows.map((m) => serializeMessage(m, viewer.userId)),
  };
}

export async function sendPickupChatMessage(params: {
  postId: string;
  senderId: string;
  senderIsSuspended?: boolean;
  body: string;
}): Promise<{ message: PickupChatMessageItem }> {
  const { postId, senderId, senderIsSuspended, body } = params;

  const rl = await checkRateLimit({
    key: `chat:send:${senderId}`,
    limit: 25,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    throw new ChatServiceError(
      "RATE_LIMITED",
      "You are sending messages too fast. Please wait a moment.",
      429,
    );
  }

  const { post, counterpartId } = await loadAuthorizedChatPost(
    postId,
    senderId,
  );

  const permissions = computePickupChatPermissions({
    postStatus: post.status,
    postIsHidden: post.isHidden,
    hasAssignedCollector: Boolean(post.assignedCollectorId),
    viewerIsSuspended: senderIsSuspended,
  });

  if (!permissions.canSend) {
    throw new ChatServiceError(
      "CHAT_CLOSED",
      permissions.readOnlyReason ?? "This conversation is read-only.",
      403,
    );
  }

  const moderation = validateChatMessageContent(body, true);

  if (!moderation.ok) {
    throw new ChatServiceError("CONTENT_BLOCKED", moderation.message, 400, {
      body: [moderation.message],
    });
  }

  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.pickupMessage.create({
      data: {
        postId,
        senderId,
        body: moderation.cleanBody,
        kind: "TEXT",
      },
      include: {
        sender: { select: { fullName: true } },
      },
    });

    await createNotificationRecord(tx, {
      userId: counterpartId,
      type: "NEW_PICKUP_MESSAGE",
      postId,
      actorId: senderId,
    });

    return msg;
  });

  publishRealtimeEvent({
    type: "marketplace:pickup_message",
    payload: {
      postId,
      senderId,
      recipientId: counterpartId,
      messageId: created.id,
    },
  });
  publishRealtimeEvent({
    type: "notifications:new",
    payload: { userId: counterpartId },
  });

  void sendPushToUser({
    userId: counterpartId,
    title: `Message from ${formatFeedDisplayName(created.sender.fullName)}`,
    body: created.body.slice(0, 120),
    url: `/dashboard?chat=${encodeURIComponent(postId)}`,
    data: {
      type: "NEW_PICKUP_MESSAGE",
      postId,
    },
  });

  return { message: serializeMessage(created, senderId) };
}

export async function markPickupChatMessagesRead(params: {
  postId: string;
  viewerId: string;
}): Promise<{ updatedCount: number }> {
  const { postId, viewerId } = params;
  const { counterpartId } = await loadAuthorizedChatPost(postId, viewerId);

  const result = await prisma.pickupMessage.updateMany({
    where: {
      postId,
      senderId: { not: viewerId },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  if (result.count > 0) {
    publishRealtimeEvent({
      type: "marketplace:pickup_messages_read",
      payload: {
        postId,
        readerId: viewerId,
        recipientId: counterpartId,
      },
    });
  }

  return { updatedCount: result.count };
}
