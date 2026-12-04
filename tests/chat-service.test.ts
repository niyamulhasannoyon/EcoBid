import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_CONTACT_LEAK_ERROR_MESSAGE,
  validateChatMessageContent,
} from "@/lib/community-moderation";

const mockTx = vi.hoisted(() => ({
  bidMessage: {
    create: vi.fn(),
  },
  notification: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

const mockDb = vi.hoisted(() => ({
  bid: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  bidMessage: {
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
  computeBidChatPermissions,
  getBidChatMessages,
  markBidChatMessagesRead,
  sendBidChatMessage,
} from "@/lib/chat-service";

function makeBidFixture(overrides?: {
  bidStatus?: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
  postStatus?:
    | "OPEN"
    | "BID_ACCEPTED"
    | "PICKUP_IN_PROGRESS"
    | "COMPLETED"
    | "CANCELLED";
  isHidden?: boolean;
}) {
  return {
    id: "bid-1",
    postId: "post-1",
    recyclerId: "rec-1",
    pricePerKg: 32,
    estimatedTotalBdt: 320,
    note: "Can bring digital scale",
    pickupEta: "2 hrs",
    status: overrides?.bidStatus ?? "PENDING",
    createdAt: new Date(),
    updatedAt: new Date(),
    recycler: {
      id: "rec-1",
      fullName: "Kamal Hasan",
      phone: "01711111111",
      avatarUrl: null,
      role: "RECYCLER" as const,
      ratingAvg: 4.9,
      ratingCount: 15,
      recycler: {
        businessName: "Green Bangla Recyclers",
        verificationStatus: "VERIFIED" as const,
      },
    },
    post: {
      id: "post-1",
      sellerId: "seller-1",
      title: "Clean PET bottles",
      category: "PLASTIC" as const,
      estimatedWeightKg: 10,
      area: "Dhanmondi, Dhaka",
      address: "House 12, Road 4, Dhanmondi",
      pickupWindow: "Afternoon (12 PM – 4 PM)",
      photos: ["/uploads/pet.jpg"],
      status: overrides?.postStatus ?? "OPEN",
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
    },
  };
}

describe("bid chat permissions & moderation", () => {
  it("allows sending only when bid/post are in active negotiation or pickup", () => {
    expect(
      computeBidChatPermissions({
        postStatus: "OPEN",
        postIsHidden: false,
        bidStatus: "PENDING",
      }),
    ).toEqual({ canSend: true, readOnlyReason: null });

    expect(
      computeBidChatPermissions({
        postStatus: "BID_ACCEPTED",
        postIsHidden: false,
        bidStatus: "ACCEPTED",
      }),
    ).toEqual({ canSend: true, readOnlyReason: null });

    expect(
      computeBidChatPermissions({
        postStatus: "PICKUP_IN_PROGRESS",
        postIsHidden: false,
        bidStatus: "ACCEPTED",
      }),
    ).toEqual({ canSend: true, readOnlyReason: null });

    expect(
      computeBidChatPermissions({
        postStatus: "COMPLETED",
        postIsHidden: false,
        bidStatus: "ACCEPTED",
      }).canSend,
    ).toBe(false);

    expect(
      computeBidChatPermissions({
        postStatus: "OPEN",
        postIsHidden: false,
        bidStatus: "REJECTED",
      }).canSend,
    ).toBe(false);

    expect(
      computeBidChatPermissions({
        postStatus: "OPEN",
        postIsHidden: false,
        bidStatus: "PENDING",
        viewerIsSuspended: true,
      }).canSend,
    ).toBe(false);
  });

  it("blocks contact leaks before acceptance, unlocks phone after acceptance, and always blocks profanity", () => {
    const leakBeforeAccept = validateChatMessageContent(
      "Call me at 01712345678",
      false,
    );
    expect(leakBeforeAccept.ok).toBe(false);
    if (!leakBeforeAccept.ok) {
      expect(leakBeforeAccept.code).toBe("CONTACT_LEAK");
      expect(leakBeforeAccept.message).toBe(CHAT_CONTACT_LEAK_ERROR_MESSAGE);
    }

    const phoneAfterAccept = validateChatMessageContent(
      "Reached gate, call 01712345678\nFlat 4B",
      true,
    );
    expect(phoneAfterAccept).toEqual({
      ok: true,
      cleanBody: "Reached gate, call 01712345678\nFlat 4B",
    });

    const profanityAfterAccept = validateChatMessageContent(
      "You asshole",
      true,
    );
    expect(profanityAfterAccept.ok).toBe(false);
    if (!profanityAfterAccept.ok) {
      expect(profanityAfterAccept.code).toBe("PROFANITY");
    }
  });
});

describe("bid chat service access, privacy, sending, and read receipts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies access to users who are neither seller nor bidder", async () => {
    mockDb.bid.findUnique.mockResolvedValueOnce(makeBidFixture());

    await expect(
      getBidChatMessages({
        bidId: "bid-1",
        viewer: { userId: "stranger-99" },
      }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("hides phone and street address from recycler while bid is PENDING, and unlocks after ACCEPTED", async () => {
    mockDb.bid.findUnique.mockResolvedValueOnce(
      makeBidFixture({ bidStatus: "PENDING", postStatus: "OPEN" }),
    );
    mockDb.bidMessage.findMany.mockResolvedValueOnce([]);

    const pendingRes = await getBidChatMessages({
      bidId: "bid-1",
      viewer: { userId: "rec-1" },
    });
    expect(pendingRes.thread.contactSharingUnlocked).toBe(false);
    expect(pendingRes.thread.counterpart.phone).toBe("");
    expect(pendingRes.thread.post.address).toBe("Dhanmondi, Dhaka");

    mockDb.bid.findUnique.mockResolvedValueOnce(
      makeBidFixture({ bidStatus: "ACCEPTED", postStatus: "BID_ACCEPTED" }),
    );
    mockDb.bidMessage.findMany.mockResolvedValueOnce([]);

    const acceptedRes = await getBidChatMessages({
      bidId: "bid-1",
      viewer: { userId: "rec-1" },
    });
    expect(acceptedRes.thread.contactSharingUnlocked).toBe(true);
    expect(acceptedRes.thread.counterpart.phone).toBe("01822222222");
    expect(acceptedRes.thread.post.address).toBe("House 12, Road 4, Dhanmondi");
  });

  it("persists message, creates notification, and publishes realtime + push events", async () => {
    mockDb.bid.findUnique.mockResolvedValueOnce(
      makeBidFixture({ bidStatus: "PENDING", postStatus: "OPEN" }),
    );
    mockTx.bidMessage.create.mockResolvedValueOnce({
      id: "msg-1",
      bidId: "bid-1",
      senderId: "rec-1",
      body: "Are the bottles dry and sorted?",
      kind: "TEXT",
      readAt: null,
      createdAt: new Date("2026-12-04T12:00:00Z"),
    });
    mockTx.notification.findFirst.mockResolvedValueOnce(null);
    mockTx.notification.create.mockResolvedValueOnce({ id: "notif-1" });

    const res = await sendBidChatMessage({
      bidId: "bid-1",
      viewer: { userId: "rec-1", fullName: "Kamal Hasan" },
      body: "Are the bottles dry and sorted?",
    });

    expect(res.message.id).toBe("msg-1");
    expect(res.message.isMine).toBe(true);
    expect(res.message.senderName).toBe("Green Bangla Recyclers");
    expect(mockTx.notification.create).toHaveBeenCalledTimes(1);
    expect(mockPublishRealtimeEvent).toHaveBeenCalledWith({
      type: "marketplace:bid_message",
      payload: {
        bidId: "bid-1",
        postId: "post-1",
        senderId: "rec-1",
        recipientId: "seller-1",
        messageId: "msg-1",
      },
    });
    expect(mockPublishRealtimeEvent).toHaveBeenCalledWith({
      type: "notifications:new",
      payload: { userId: "seller-1" },
    });
    expect(mockSendPushToUser).toHaveBeenCalledTimes(1);
  });

  it("rejects sending messages when conversation is read-only", async () => {
    mockDb.bid.findUnique.mockResolvedValueOnce(
      makeBidFixture({ bidStatus: "REJECTED", postStatus: "BID_ACCEPTED" }),
    );

    await expect(
      sendBidChatMessage({
        bidId: "bid-1",
        viewer: { userId: "rec-1", fullName: "Kamal Hasan" },
        body: "Hello?",
      }),
    ).rejects.toBeInstanceOf(ChatServiceError);
  });

  it("marks incoming messages read and notifies the sender", async () => {
    mockDb.bid.findUnique.mockResolvedValueOnce({
      id: "bid-1",
      postId: "post-1",
      recyclerId: "rec-1",
      post: { sellerId: "seller-1" },
    });
    mockDb.bidMessage.updateMany.mockResolvedValueOnce({ count: 2 });
    mockDb.notification.updateMany.mockResolvedValueOnce({ count: 1 });

    const res = await markBidChatMessagesRead({
      bidId: "bid-1",
      viewerId: "seller-1",
    });

    expect(res.updatedCount).toBe(2);
    expect(mockPublishRealtimeEvent).toHaveBeenCalledWith({
      type: "marketplace:bid_messages_read",
      payload: {
        bidId: "bid-1",
        postId: "post-1",
        readerId: "seller-1",
        recipientId: "rec-1",
      },
    });
  });
});
