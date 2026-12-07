import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_CONTACT_LEAK_ERROR_MESSAGE,
  validateChatMessageContent,
} from "@/lib/community-moderation";

const mockTx = vi.hoisted(() => ({
  pickupMessage: {
    create: vi.fn(),
  },
  notification: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

const mockDb = vi.hoisted(() => ({
  wastePost: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  pickupMessage: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
    groupBy: vi.fn(),
  },
  notification: {
    updateMany: vi.fn(),
  },
}));

const mockPublishRealtimeEvent = vi.hoisted(() => vi.fn());
const mockSendPushToUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    ...mockDb,
  },
}));

vi.mock("@/lib/realtime-bus", () => ({
  publishRealtimeEvent: mockPublishRealtimeEvent,
}));

vi.mock("@/lib/push-notifications", () => ({
  sendPushToUser: mockSendPushToUser,
}));

import {
  ChatServiceError,
  computePickupChatPermissions,
  getPickupChatMessages,
  markPickupChatMessagesRead,
  sendPickupChatMessage,
} from "@/lib/chat-service";

function makePostFixture(overrides?: {
  postStatus?:
    | "OPEN"
    | "COLLECTOR_ASSIGNED"
    | "PICKUP_IN_PROGRESS"
    | "COLLECTED"
    | "COMPLETED"
    | "CANCELLED";
  hasAssignedCollector?: boolean;
  isHidden?: boolean;
}) {
  const hasCollector = overrides?.hasAssignedCollector ?? true;
  return {
    id: "post-1",
    sellerId: "seller-1",
    assignedCollectorId: hasCollector ? "col-1" : null,
    title: "Clean PET bottles",
    category: "PLASTIC" as const,
    estimatedWeightKg: 10,
    area: "Dhanmondi, Dhaka",
    address: "House 12, Road 4, Dhanmondi",
    pickupWindow: "Afternoon (12 PM – 4 PM)",
    photos: ["/uploads/pet.jpg"],
    status: overrides?.postStatus ?? "COLLECTOR_ASSIGNED",
    isHidden: overrides?.isHidden ?? false,
    seller: {
      id: "seller-1",
      fullName: "Farhana Rahman",
      phone: "01822222222",
      avatarUrl: null,
      role: "HOUSEHOLD" as const,
      ratingAvg: 4.8,
      ratingCount: 8,
    },
    assignedCollector: hasCollector
      ? {
          id: "col-1",
          fullName: "Kamal Hasan",
          phone: "01711111111",
          avatarUrl: null,
          role: "COLLECTOR" as const,
          ratingAvg: 4.9,
          ratingCount: 15,
          collector: {
            businessName: "Green Bangla Collectors",
            verificationStatus: "VERIFIED" as const,
          },
        }
      : null,
  };
}

describe("pickup chat permissions & moderation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows sending only when collector is assigned and pickup is active", () => {
    expect(
      computePickupChatPermissions({
        postStatus: "COLLECTOR_ASSIGNED",
        postIsHidden: false,
        hasAssignedCollector: true,
      }).canSend,
    ).toBe(true);

    expect(
      computePickupChatPermissions({
        postStatus: "PICKUP_IN_PROGRESS",
        postIsHidden: false,
        hasAssignedCollector: true,
      }).canSend,
    ).toBe(true);

    expect(
      computePickupChatPermissions({
        postStatus: "COMPLETED",
        postIsHidden: false,
        hasAssignedCollector: true,
      }).canSend,
    ).toBe(false);

    expect(
      computePickupChatPermissions({
        postStatus: "OPEN",
        postIsHidden: false,
        hasAssignedCollector: false,
      }).canSend,
    ).toBe(false);
  });

  it("validates chat message content", () => {
    const leaked = validateChatMessageContent("Call me at 01712345678", false);
    expect(leaked.ok).toBe(false);
    if (!leaked.ok) {
      expect(leaked.message).toBe(CHAT_CONTACT_LEAK_ERROR_MESSAGE);
    }

    const allowed = validateChatMessageContent("On my way! 01712345678", true);
    expect(allowed.ok).toBe(true);
  });

  it("loads pickup chat messages and marks counterpart messages read", async () => {
    mockDb.wastePost.findUnique.mockResolvedValueOnce(makePostFixture());
    mockDb.pickupMessage.updateMany.mockResolvedValueOnce({ count: 1 });
    mockDb.pickupMessage.findMany.mockResolvedValueOnce([
      {
        id: "msg-1",
        postId: "post-1",
        senderId: "col-1",
        body: "Coming at 3 PM",
        kind: "TEXT",
        readAt: null,
        createdAt: new Date(),
        sender: { fullName: "Kamal Hasan" },
      },
    ]);

    const res = await getPickupChatMessages({
      postId: "post-1",
      viewer: { userId: "seller-1" },
      markRead: true,
    });

    expect(res.thread.postId).toBe("post-1");
    expect(res.messages).toHaveLength(1);
    expect(mockPublishRealtimeEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "marketplace:pickup_messages_read" }),
    );
  });

  it("sends pickup chat message and notifies counterpart", async () => {
    mockDb.wastePost.findUnique.mockResolvedValueOnce(makePostFixture());
    mockTx.pickupMessage.create.mockResolvedValueOnce({
      id: "msg-2",
      postId: "post-1",
      senderId: "seller-1",
      body: "Waiting at the gate",
      kind: "TEXT",
      readAt: null,
      createdAt: new Date(),
      sender: { fullName: "Farhana Rahman" },
    });
    mockTx.notification.findFirst.mockResolvedValueOnce(null);
    mockTx.notification.create.mockResolvedValueOnce({ id: "notif-1" });

    const res = await sendPickupChatMessage({
      postId: "post-1",
      senderId: "seller-1",
      body: "Waiting at the gate",
    });

    expect(res.message.body).toBe("Waiting at the gate");
    expect(mockPublishRealtimeEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "marketplace:pickup_message" }),
    );
  });

  it("marks messages read and rejects unauthorized users", async () => {
    mockDb.wastePost.findUnique.mockResolvedValueOnce(makePostFixture());
    mockDb.pickupMessage.updateMany.mockResolvedValueOnce({ count: 2 });

    const res = await markPickupChatMessagesRead({
      postId: "post-1",
      viewerId: "col-1",
    });
    expect(res.updatedCount).toBe(2);

    mockDb.wastePost.findUnique.mockResolvedValueOnce(makePostFixture());
    await expect(
      markPickupChatMessagesRead({
        postId: "post-1",
        viewerId: "stranger-1",
      }),
    ).rejects.toBeInstanceOf(ChatServiceError);
  });
});
