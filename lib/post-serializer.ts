import type { Prisma, UserRole } from "@prisma/client";
import {
  COMMENT_EDIT_WINDOW_MS,
  formatFeedDisplayName,
  getAvatarInitials,
  getAvatarTone,
} from "@/lib/community-config";
import { haversineDistanceKm } from "@/lib/geo";
import type {
  CommunityCommentItem,
  CommunityPostItem,
} from "@/types/community";
import type { WastePostItem } from "@/types/marketplace";

export const fullPostInclude = {
  seller: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      area: true,
      ratingAvg: true,
      ratingCount: true,
    },
  },
  bids: {
    include: {
      recycler: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          area: true,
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
    },
    orderBy: [
      { pricePerKg: "desc" },
      { recycler: { ratingAvg: "desc" } },
      { createdAt: "desc" },
    ],
  },
  acceptedBid: {
    include: {
      recycler: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          area: true,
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
    },
  },
  transaction: true,
  ratings: true,
  disputes: {
    orderBy: { createdAt: "desc" },
  },
} satisfies Prisma.WastePostInclude;

export type FullWastePost = Prisma.WastePostGetPayload<{
  include: typeof fullPostInclude;
}>;

export function serializeWastePost(
  post: FullWastePost,
  viewer: {
    userId: string;
    lat?: number | null;
    lng?: number | null;
    unreadChatMap?: Map<string, number>;
    lastMessageMap?: Map<
      string,
      { body: string; createdAt: string; senderId: string }
    >;
  },
): WastePostItem {
  const isSeller = post.sellerId === viewer.userId;
  const isAcceptedRecycler = post.acceptedBid?.recyclerId === viewer.userId;

  const mapBid = (bid: FullWastePost["bids"][number]) => ({
    id: bid.id,
    postId: bid.postId,
    recyclerId: bid.recyclerId,
    pricePerKg: bid.pricePerKg,
    estimatedTotalBdt: bid.estimatedTotalBdt,
    note: bid.note,
    pickupEta: bid.pickupEta,
    status: bid.status,
    createdAt: bid.createdAt.toISOString(),
    updatedAt: bid.updatedAt.toISOString(),
    ...(viewer.unreadChatMap
      ? { unreadChatCount: viewer.unreadChatMap.get(bid.id) ?? 0 }
      : {}),
    ...(viewer.lastMessageMap
      ? { lastMessagePreview: viewer.lastMessageMap.get(bid.id) ?? null }
      : {}),
    recycler: {
      id: bid.recycler.id,
      fullName: bid.recycler.fullName,
      phone: isSeller || isAcceptedRecycler ? bid.recycler.phone : "",
      area: bid.recycler.area,
      ratingAvg: bid.recycler.ratingAvg,
      ratingCount: bid.recycler.ratingCount,
      businessName: bid.recycler.recycler?.businessName ?? null,
      verificationStatus: bid.recycler.recycler?.verificationStatus ?? null,
    },
  });

  return {
    id: post.id,
    sellerId: post.sellerId,
    category: post.category,
    title: post.title,
    description: post.description,
    estimatedWeightKg: post.estimatedWeightKg,
    photos: post.photos,
    address: isSeller || isAcceptedRecycler ? post.address : post.area,
    area: post.area,
    lat: post.lat,
    lng: post.lng,
    pickupWindow: post.pickupWindow,
    status: post.status,
    acceptedBidId: post.acceptedBidId,
    // Only reveal the 4-digit pickup OTP to the household seller
    pickupOtp: isSeller ? post.pickupOtp : null,
    distanceKm: haversineDistanceKm(viewer.lat, viewer.lng, post.lat, post.lng),
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    seller: {
      id: post.seller.id,
      fullName: post.seller.fullName,
      phone: isSeller || isAcceptedRecycler ? post.seller.phone : "",
      area: post.seller.area,
      ratingAvg: post.seller.ratingAvg,
      ratingCount: post.seller.ratingCount,
    },
    bids: post.bids.map(mapBid),
    acceptedBid: post.acceptedBid ? mapBid(post.acceptedBid) : null,
    transaction: post.transaction
      ? {
          id: post.transaction.id,
          postId: post.transaction.postId,
          bidId: post.transaction.bidId,
          actualWeightKg: post.transaction.actualWeightKg,
          pricePerKg: post.transaction.pricePerKg,
          totalAmountBdt: post.transaction.totalAmountBdt,
          paymentMethod: post.transaction.paymentMethod,
          otpVerifiedAt: post.transaction.otpVerifiedAt.toISOString(),
          completedAt: post.transaction.completedAt.toISOString(),
        }
      : null,
    ratings: post.ratings.map((r) => ({
      id: r.id,
      postId: r.postId,
      fromUserId: r.fromUserId,
      toUserId: r.toUserId,
      score: r.score,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    disputes: post.disputes.map((d) => ({
      id: d.id,
      postId: d.postId,
      reporterId: d.reporterId,
      reason: d.reason,
      details: d.details,
      status: d.status,
      createdAt: d.createdAt.toISOString(),
    })),
  };
}

/**
 * Privacy-safe feed projection: intentionally omits seller phone/email/full address,
 * pickupOtp, raw lat/lng, and other recyclers' bid identities.
 */
export const feedCommentSelect = {
  id: true,
  postId: true,
  authorId: true,
  parentId: true,
  body: true,
  status: true,
  likeCount: true,
  editedAt: true,
  createdAt: true,
  author: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      role: true,
      recycler: {
        select: {
          businessName: true,
          verificationStatus: true,
        },
      },
    },
  },
} satisfies Prisma.PostCommentSelect;

export type FeedCommentRecord = Prisma.PostCommentGetPayload<{
  select: typeof feedCommentSelect;
}>;

export function buildFeedPostSelect(viewerId: string) {
  return {
    id: true,
    sellerId: true,
    category: true,
    title: true,
    description: true,
    estimatedWeightKg: true,
    photos: true,
    area: true,
    lat: true,
    lng: true,
    pickupWindow: true,
    status: true,
    likeCount: true,
    commentCount: true,
    createdAt: true,
    updatedAt: true,
    seller: {
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        area: true,
        ratingAvg: true,
        ratingCount: true,
      },
    },
    bids: {
      where: {
        status: { in: ["PENDING", "ACCEPTED"] },
      },
      select: {
        id: true,
        recyclerId: true,
        pricePerKg: true,
        estimatedTotalBdt: true,
        note: true,
        pickupEta: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ pricePerKg: "desc" }, { createdAt: "desc" }],
    },
    likes: {
      where: { userId: viewerId },
      select: { id: true },
      take: 1,
    },
    saves: {
      where: { userId: viewerId },
      select: { id: true },
      take: 1,
    },
  } satisfies Prisma.WastePostSelect;
}

export type FeedWastePost = Prisma.WastePostGetPayload<{
  select: ReturnType<typeof buildFeedPostSelect>;
}>;

export function serializeFeedComment(
  comment: FeedCommentRecord,
  viewer: {
    userId: string;
    role: UserRole;
  },
  postSellerId: string,
  options?: {
    viewerLikedIds?: Set<string>;
    replyCount?: number;
    replies?: CommunityCommentItem[];
    nowMs?: number;
  },
): CommunityCommentItem {
  const nowMs = options?.nowMs ?? Date.now();
  const displayName = formatFeedDisplayName(comment.author.fullName);
  const isVerifiedRecycler =
    comment.author.role === "RECYCLER" &&
    comment.author.recycler?.verificationStatus === "VERIFIED";
  const isAuthor = comment.authorId === viewer.userId;
  const isPostOwner = postSellerId === viewer.userId;
  const isAdmin = viewer.role === "ADMIN";
  const withinEditWindow =
    nowMs - comment.createdAt.getTime() <= COMMENT_EDIT_WINDOW_MS;

  const isVisible = comment.status === "VISIBLE";

  return {
    id: comment.id,
    postId: comment.postId,
    parentId: comment.parentId,
    body: isVisible
      ? comment.body
      : comment.status === "HIDDEN"
        ? "[Hidden by moderator]"
        : "[Comment deleted]",
    status: comment.status,
    likeCount: comment.likeCount,
    viewerHasLiked: options?.viewerLikedIds?.has(comment.id) ?? false,
    createdAt: comment.createdAt.toISOString(),
    editedAt: comment.editedAt ? comment.editedAt.toISOString() : null,
    replyCount: options?.replyCount ?? options?.replies?.length ?? 0,
    ...(options?.replies ? { replies: options.replies } : {}),
    author: {
      id: comment.author.id,
      displayName,
      role: comment.author.role,
      isVerifiedRecycler,
      businessName: isVerifiedRecycler
        ? (comment.author.recycler?.businessName ?? null)
        : null,
      initials: getAvatarInitials(displayName),
      avatarUrl: comment.author.avatarUrl ?? null,
      avatarColor: getAvatarTone(comment.author.id),
    },
    canEdit: isVisible && isAuthor && withinEditWindow,
    canDelete: isVisible && (isAuthor || isPostOwner || isAdmin),
  };
}

export function serializeFeedPost(
  post: FeedWastePost,
  viewer: {
    userId: string;
    role: UserRole;
    lat?: number | null;
    lng?: number | null;
  },
  recentComments: CommunityCommentItem[] = [],
  unreadChatByBidId?: Map<string, number>,
): CommunityPostItem {
  const sellerDisplayName = formatFeedDisplayName(post.seller.fullName);
  const activeBids = post.bids.filter(
    (b) => b.status === "PENDING" || b.status === "ACCEPTED",
  );
  const topBid = activeBids[0] ?? null;
  const viewerBid =
    viewer.role === "RECYCLER"
      ? (post.bids.find((b) => b.recyclerId === viewer.userId) ?? null)
      : null;

  return {
    id: post.id,
    sellerId: post.sellerId,
    category: post.category,
    title: post.title,
    description: post.description,
    estimatedWeightKg: post.estimatedWeightKg,
    photos: post.photos,
    area: post.area,
    pickupWindow: post.pickupWindow,
    status: post.status,
    distanceKm: haversineDistanceKm(viewer.lat, viewer.lng, post.lat, post.lng),
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    viewerHasLiked: post.likes.length > 0,
    viewerHasSaved: post.saves.length > 0,
    seller: {
      id: post.seller.id,
      displayName: sellerDisplayName,
      area: post.seller.area,
      ratingAvg: post.seller.ratingAvg,
      ratingCount: post.seller.ratingCount,
      initials: getAvatarInitials(sellerDisplayName),
      avatarUrl: post.seller.avatarUrl ?? null,
      avatarColor: getAvatarTone(post.seller.id),
    },
    bidSummary: {
      count: activeBids.length,
      topPricePerKg: topBid ? topBid.pricePerKg : null,
      ...(unreadChatByBidId
        ? {
            unreadChatCount:
              post.sellerId === viewer.userId
                ? activeBids.reduce(
                    (sum, b) => sum + (unreadChatByBidId.get(b.id) ?? 0),
                    0,
                  )
                : viewerBid
                  ? (unreadChatByBidId.get(viewerBid.id) ?? 0)
                  : 0,
          }
        : {}),
    },
    myBid: viewerBid
      ? {
          id: viewerBid.id,
          pricePerKg: viewerBid.pricePerKg,
          estimatedTotalBdt: viewerBid.estimatedTotalBdt,
          note: viewerBid.note,
          pickupEta: viewerBid.pickupEta,
          status: viewerBid.status,
          createdAt: viewerBid.createdAt.toISOString(),
          updatedAt: viewerBid.updatedAt.toISOString(),
          ...(unreadChatByBidId
            ? { unreadChatCount: unreadChatByBidId.get(viewerBid.id) ?? 0 }
            : {}),
        }
      : null,
    recentComments,
    isOwner: post.sellerId === viewer.userId,
  };
}
