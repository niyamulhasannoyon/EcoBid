import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONTACT_LEAK_ERROR_MESSAGE,
  validateCommentContent,
} from "@/lib/community-moderation";
import { serializeFeedPost } from "@/lib/post-serializer";

const mockTx = vi.hoisted(() => ({
  wastePost: {
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
  },
  postLike: {
    deleteMany: vi.fn(),
    create: vi.fn(),
  },
  postSave: {
    deleteMany: vi.fn(),
    create: vi.fn(),
  },
  postComment: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  notification: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  adminAuditLog: {
    create: vi.fn(),
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    wastePost: mockTx.wastePost,
    postComment: mockTx.postComment,
  },
}));

import {
  CommunityServiceError,
  createPostComment,
  deletePostComment,
  editPostComment,
  togglePostLike,
} from "@/lib/community-service";

const householdViewer = {
  userId: "user-hh-1",
  role: "HOUSEHOLD" as const,
  area: "Dhanmondi, Dhaka",
  lat: 23.7461,
  lng: 90.3742,
  isSuspended: false,
  commentBannedUntil: null,
};

const pendingRecyclerViewer = {
  userId: "user-rec-pending",
  role: "RECYCLER" as const,
  area: "Mirpur, Dhaka",
  lat: 23.8041,
  lng: 90.3667,
  isSuspended: false,
  commentBannedUntil: null,
};

describe("comment leak & profanity filter", () => {
  it("rejects Bangladesh phone numbers, Bengali digits, emails, URLs, and handles", () => {
    const leaks = [
      "Call me at 01712345678",
      "Number +880 1812-345678",
      "আমার নম্বর ০১৭১২৩৪৫৬৭৮",
      "Email me rahim.dhaka@gmail.com",
      "Visit https://wa.me/8801712345678",
      "Check fb.com/scrapbuyer",
      "DM me @rahim_scrap",
      "WhatsApp me for pickup",
    ];

    for (const text of leaks) {
      const res = validateCommentContent(text);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("CONTACT_LEAK");
        expect(res.message).toBe(CONTACT_LEAK_ERROR_MESSAGE);
      }
    }
  });

  it("rejects profanity in English and Bengali", () => {
    const resEn = validateCommentContent("You are an asshole");
    expect(resEn.ok).toBe(false);
    if (!resEn.ok) expect(resEn.code).toBe("PROFANITY");

    const resBn = validateCommentContent("একদম হারামি লোক");
    expect(resBn.ok).toBe(false);
    if (!resBn.ok) expect(resBn.code).toBe("PROFANITY");
  });

  it("allows clean marketplace questions", () => {
    const res1 = validateCommentContent(
      "Are the PET bottles rinsed and caps separated? Can pick up before 5 PM.",
    );
    expect(res1.ok).toBe(true);

    const res2 = validateCommentContent("বোতলগুলো কি পরিষ্কার করা আছে?");
    expect(res2.ok).toBe(true);
  });
});

describe("like toggle idempotency & counter integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("likes a post, increments counter once, and handles concurrent P2002 idempotently", async () => {
    mockTx.wastePost.findUnique
      .mockResolvedValueOnce({
        id: "post-1",
        sellerId: "seller-99",
        status: "OPEN",
        isHidden: false,
        likeCount: 4,
      })
      .mockResolvedValueOnce({
        id: "post-1",
        sellerId: "seller-99",
        status: "OPEN",
        isHidden: false,
        likeCount: 5,
      });
    mockTx.wastePost.findUniqueOrThrow.mockResolvedValueOnce({
      likeCount: 5,
    });

    mockTx.postLike.deleteMany.mockResolvedValue({ count: 0 });
    mockTx.postLike.create
      .mockResolvedValueOnce({ id: "like-1" })
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint", {
          code: "P2002",
          clientVersion: "6.19.3",
        }),
      );
    mockTx.wastePost.update.mockResolvedValueOnce({ likeCount: 5 });
    mockTx.notification.findFirst.mockResolvedValueOnce(null);
    mockTx.notification.create.mockResolvedValueOnce({ id: "notif-1" });

    const first = await togglePostLike({
      postId: "post-1",
      viewer: householdViewer,
    });
    expect(first).toEqual({ liked: true, likeCount: 5 });
    expect(mockTx.wastePost.update).toHaveBeenCalledTimes(1);

    // Concurrent duplicate request hitting P2002 returns liked: true without double incrementing
    const concurrent = await togglePostLike({
      postId: "post-1",
      viewer: householdViewer,
    });
    expect(concurrent).toEqual({ liked: true, likeCount: 5 });
    expect(mockTx.wastePost.update).toHaveBeenCalledTimes(1);
  });

  it("unlikes a post and clamps counter at >= 0", async () => {
    mockTx.wastePost.findUnique.mockResolvedValueOnce({
      id: "post-1",
      sellerId: "seller-99",
      status: "OPEN",
      isHidden: false,
      likeCount: 0,
    });
    mockTx.postLike.deleteMany.mockResolvedValueOnce({ count: 1 });
    mockTx.wastePost.update.mockResolvedValueOnce({ likeCount: 0 });

    const res = await togglePostLike({
      postId: "post-1",
      viewer: householdViewer,
    });
    expect(res).toEqual({ liked: false, likeCount: 0 });
  });
});

describe("comment rules, counter integrity, and permission matrix", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows PENDING recycler to comment and increments WastePost.commentCount", async () => {
    mockTx.wastePost.findUnique.mockResolvedValueOnce({
      id: "post-1",
      sellerId: "seller-99",
      status: "OPEN",
      isHidden: false,
    });
    mockTx.postComment.findMany.mockResolvedValueOnce([]);
    mockTx.postComment.create.mockResolvedValueOnce({
      id: "c-1",
      postId: "post-1",
      authorId: pendingRecyclerViewer.userId,
      parentId: null,
      body: "Can pick up today afternoon.",
      status: "VISIBLE",
      likeCount: 0,
      editedAt: null,
      createdAt: new Date(),
      author: {
        id: pendingRecyclerViewer.userId,
        fullName: "Kamal Hasan",
        role: "RECYCLER",
        recycler: { businessName: "Kamal Scrap", verificationStatus: "PENDING" },
      },
    });
    mockTx.wastePost.update.mockResolvedValueOnce({ commentCount: 1 });
    mockTx.notification.create.mockResolvedValueOnce({ id: "notif-c1" });

    const res = await createPostComment({
      postId: "post-1",
      viewer: pendingRecyclerViewer,
      body: "Can pick up today afternoon.",
    });

    expect(res.commentCount).toBe(1);
    expect(res.comment.author.displayName).toBe("Kamal H.");
    expect(res.comment.author.isVerifiedRecycler).toBe(false);
  });

  it("enforces 1-level reply depth and collapses duplicate spam", async () => {
    mockTx.wastePost.findUnique.mockResolvedValueOnce({
      id: "post-1",
      sellerId: "seller-99",
      status: "OPEN",
      isHidden: false,
    });
    mockTx.postComment.findUnique.mockResolvedValueOnce({
      id: "reply-1",
      postId: "post-1",
      parentId: "top-1",
      authorId: "other-user",
      status: "VISIBLE",
    });

    await expect(
      createPostComment({
        postId: "post-1",
        viewer: householdViewer,
        body: "Nested reply",
        parentId: "reply-1",
      }),
    ).rejects.toThrowError(/one level/i);

    mockTx.wastePost.findUnique.mockResolvedValueOnce({
      id: "post-1",
      sellerId: "seller-99",
      status: "OPEN",
      isHidden: false,
    });
    mockTx.postComment.findMany.mockResolvedValueOnce([
      { body: "Same text twice" },
    ]);

    await expect(
      createPostComment({
        postId: "post-1",
        viewer: householdViewer,
        body: "Same text twice",
      }),
    ).rejects.toThrowError(/already posted/i);
  });

  it("enforces 10-minute edit window and post-owner delete permission", async () => {
    mockTx.postComment.findUnique.mockResolvedValueOnce({
      id: "c-old",
      postId: "post-1",
      authorId: householdViewer.userId,
      status: "VISIBLE",
      createdAt: new Date(Date.now() - 11 * 60 * 1000),
      post: { sellerId: "seller-99" },
    });

    await expect(
      editPostComment({
        commentId: "c-old",
        viewer: householdViewer,
        body: "Edited too late",
      }),
    ).rejects.toThrowError(/10 minutes/i);

    // Post owner deletes someone else's comment + 2 child replies -> commentCount decrements by 3
    mockTx.postComment.findUnique.mockResolvedValueOnce({
      id: "c-top",
      postId: "post-1",
      authorId: "other-author",
      status: "VISIBLE",
      post: { sellerId: householdViewer.userId, commentCount: 5 },
    });
    mockTx.postComment.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 2 });
    mockTx.wastePost.update.mockResolvedValueOnce({ commentCount: 2 });

    const del = await deletePostComment({
      commentId: "c-top",
      viewer: householdViewer,
    });
    expect(del.commentCount).toBe(2);
  });

  it("blocks suspended users (read-only) and comment-banned users", async () => {
    const suspended = { ...householdViewer, isSuspended: true };
    await expect(
      togglePostLike({ postId: "post-1", viewer: suspended }),
    ).rejects.toBeInstanceOf(CommunityServiceError);

    const banned = {
      ...householdViewer,
      commentBannedUntil: new Date(Date.now() + 60 * 60 * 1000),
    };
    await expect(
      createPostComment({ postId: "post-1", viewer: banned, body: "Hello" }),
    ).rejects.toThrowError(/restricted/i);
  });
});

describe("privacy-safe feed serializer", () => {
  it("strips phone, address, OTP, and other bidders' identities", () => {
    const now = new Date();
    const dto = serializeFeedPost(
      {
        id: "post-1",
        sellerId: "seller-1",
        category: "PLASTIC",
        title: "Clean PET bottles",
        description: "Sorted clear PET bottles ready for pickup.",
        estimatedWeightKg: 12,
        photos: ["/uploads/a.jpg"],
        area: "Dhanmondi, Dhaka",
        lat: 23.7461,
        lng: 90.3742,
        pickupWindow: "Afternoon (12 PM – 4 PM)",
        status: "OPEN",
        likeCount: 3,
        commentCount: 1,
        createdAt: now,
        updatedAt: now,
        seller: {
          id: "seller-1",
          fullName: "Farhana Rahman",
          avatarUrl: null,
          area: "Dhanmondi, Dhaka",
          ratingAvg: 4.8,
          ratingCount: 12,
        },
        bids: [
          {
            id: "bid-1",
            recyclerId: "other-recycler",
            pricePerKg: 38,
            estimatedTotalBdt: 456,
            note: "Private note",
            pickupEta: "2 PM",
            status: "PENDING",
            createdAt: now,
            updatedAt: now,
          },
          {
            id: "bid-2",
            recyclerId: pendingRecyclerViewer.userId,
            pricePerKg: 35,
            estimatedTotalBdt: 420,
            note: "My own bid",
            pickupEta: "3 PM",
            status: "PENDING",
            createdAt: now,
            updatedAt: now,
          },
        ],
        likes: [],
        saves: [{ id: "save-1" }],
      },
      pendingRecyclerViewer,
    );

    const json = JSON.stringify(dto);
    expect(dto.seller.displayName).toBe("Farhana R.");
    expect(dto.bidSummary).toEqual({ count: 2, topPricePerKg: 38 });
    expect(dto.myBid?.id).toBe("bid-2");
    expect(dto.viewerHasSaved).toBe(true);
    expect(json).not.toContain("Private note");
    expect(json).not.toContain("pickupOtp");
    expect(json).not.toContain("address");
    expect(json).not.toContain("other-recycler");
  });
});
