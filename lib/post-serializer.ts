import type { Prisma, UserRole, WasteCategory } from "@prisma/client";
import {
  COMMENT_EDIT_WINDOW_MS,
  formatFeedDisplayName,
  getAvatarInitials,
  getAvatarTone,
} from "@/lib/community-config";
import { WASTE_CATEGORY_META } from "@/lib/constants";
import { haversineDistanceKm } from "@/lib/geo";
import {
  estimateCollectorPoints,
  estimateHouseholdPoints,
} from "@/lib/rewards-service";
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
  assignedCollector: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      area: true,
      ratingAvg: true,
      ratingCount: true,
      collector: {
        select: {
          businessName: true,
          verificationStatus: true,
          vehicleType: true,
        },
      },
    },
  },
  assignedHub: {
    select: {
      id: true,
      name: true,
      area: true,
      address: true,
      lat: true,
      lng: true,
      isActive: true,
    },
  },
  collectionRecord: true,
  ratings: true,
  disputes: {
    orderBy: { createdAt: "desc" },
  },
} satisfies Prisma.WastePostInclude;

export type FullWastePost = Prisma.WastePostGetPayload<{
  include: typeof fullPostInclude;
}>;

export interface RateAndRewardLookup {
  rateByCategory?: Map<WasteCategory, number>;
  householdPointsPerBdt?: number;
  collectorPointsPerBdt?: number;
  collectorPointsPerKg?: number;
  collectorBasePickupPoints?: number;
}

function getRateForCategory(
  category: WasteCategory,
  rateByCategory?: Map<WasteCategory, number>,
): number {
  const fromMap = rateByCategory?.get(category);
  if (typeof fromMap === "number" && fromMap > 0) return fromMap;
  return WASTE_CATEGORY_META[category].defaultFixed;
}

export function serializeWastePost(
  post: FullWastePost,
  viewer: {
    userId: string;
    role?: UserRole;
    lat?: number | null;
    lng?: number | null;
    unreadChatMap?: Map<string, number>;
    lookup?: RateAndRewardLookup;
  },
): WastePostItem {
  const isSeller = post.sellerId === viewer.userId;
  const isAssignedCollector = post.assignedCollectorId === viewer.userId;
  const isAdmin = viewer.role === "ADMIN";
  const canSeePrivateContact = isSeller || isAssignedCollector || isAdmin;

  const ratePerKg = getRateForCategory(
    post.category,
    viewer.lookup?.rateByCategory,
  );
  const estimatedValueBdt = Math.round(post.estimatedWeightKg * ratePerKg);
  const householdPointsPerBdt = viewer.lookup?.householdPointsPerBdt ?? 1;
  const collectorPointsPerBdt = viewer.lookup?.collectorPointsPerBdt ?? 0.5;
  const collectorBasePickupPoints =
    viewer.lookup?.collectorBasePickupPoints ?? 0;

  return {
    id: post.id,
    sellerId: post.sellerId,
    assignedCollectorId: post.assignedCollectorId,
    assignedHubId: post.assignedHubId,
    category: post.category,
    title: post.title,
    description: post.description,
    estimatedWeightKg: post.estimatedWeightKg,
    photos: post.photos,
    address: canSeePrivateContact ? post.address : post.area,
    area: post.area,
    lat: post.lat,
    lng: post.lng,
    pickupWindow: post.pickupWindow,
    status: post.status,
    pickupOtp: isSeller ? post.pickupOtp : null,
    claimedAt: post.claimedAt ? post.claimedAt.toISOString() : null,
    pickupStartedAt: post.pickupStartedAt
      ? post.pickupStartedAt.toISOString()
      : null,
    collectedAt: post.collectedAt ? post.collectedAt.toISOString() : null,
    hubVerifiedAt: post.hubVerifiedAt
      ? post.hubVerifiedAt.toISOString()
      : null,
    distanceKm: haversineDistanceKm(viewer.lat, viewer.lng, post.lat, post.lng),
    estimatedRateBdt: ratePerKg,
    estimatedValueBdt,
    estimatedHouseholdPoints: estimateHouseholdPoints(
      post.estimatedWeightKg,
      ratePerKg,
      householdPointsPerBdt,
    ),
    estimatedCollectorPoints: estimateCollectorPoints(
      estimatedValueBdt,
      collectorPointsPerBdt,
      collectorBasePickupPoints,
    ),
    ...(viewer.unreadChatMap
      ? { unreadChatCount: viewer.unreadChatMap.get(post.id) ?? 0 }
      : {}),
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    seller: {
      id: post.seller.id,
      fullName: post.seller.fullName,
      phone: canSeePrivateContact ? post.seller.phone : "",
      area: post.seller.area,
      ratingAvg: post.seller.ratingAvg,
      ratingCount: post.seller.ratingCount,
    },
    assignedCollector: post.assignedCollector
      ? {
          id: post.assignedCollector.id,
          fullName: post.assignedCollector.fullName,
          phone: canSeePrivateContact ? post.assignedCollector.phone : "",
          area: post.assignedCollector.area,
          ratingAvg: post.assignedCollector.ratingAvg,
          ratingCount: post.assignedCollector.ratingCount,
          businessName: post.assignedCollector.collector?.businessName ?? null,
          verificationStatus:
            post.assignedCollector.collector?.verificationStatus ?? null,
          vehicleType: post.assignedCollector.collector?.vehicleType ?? null,
        }
      : null,
    assignedHub: post.assignedHub
      ? {
          id: post.assignedHub.id,
          name: post.assignedHub.name,
          area: post.assignedHub.area,
          address: post.assignedHub.address,
          lat: post.assignedHub.lat,
          lng: post.assignedHub.lng,
          isActive: post.assignedHub.isActive,
        }
      : null,
    collectionRecord: post.collectionRecord
      ? {
          id: post.collectionRecord.id,
          postId: post.collectionRecord.postId,
          collectorId: post.collectionRecord.collectorId,
          hubId: post.collectionRecord.hubId,
          actualWeightKg: post.collectionRecord.actualWeightKg,
          ratePerKgBdt: post.collectionRecord.ratePerKgBdt,
          totalValueBdt: post.collectionRecord.totalValueBdt,
          householdPointsAwarded:
            post.collectionRecord.householdPointsAwarded,
          hubVerifiedWeightKg: post.collectionRecord.hubVerifiedWeightKg,
          collectorPointsAwarded:
            post.collectionRecord.collectorPointsAwarded,
          otpVerifiedAt: post.collectionRecord.otpVerifiedAt.toISOString(),
          hubVerifiedAt: post.collectionRecord.hubVerifiedAt
            ? post.collectionRecord.hubVerifiedAt.toISOString()
            : null,
          verifiedByAdminId: post.collectionRecord.verifiedByAdminId,
          createdAt: post.collectionRecord.createdAt.toISOString(),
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
 * pickupOtp, and raw lat/lng.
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
      collector: {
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
    assignedCollectorId: true,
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
  const isVerifiedCollector =
    comment.author.role === "COLLECTOR" &&
    comment.author.collector?.verificationStatus === "VERIFIED";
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
      isVerifiedCollector,
      businessName: isVerifiedCollector
        ? (comment.author.collector?.businessName ?? null)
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
    lookup?: RateAndRewardLookup;
  },
  recentComments: CommunityCommentItem[] = [],
  unreadChatByPostId?: Map<string, number>,
): CommunityPostItem {
  const sellerDisplayName = formatFeedDisplayName(post.seller.fullName);
  const ratePerKg = getRateForCategory(
    post.category,
    viewer.lookup?.rateByCategory,
  );
  const estimatedValueBdt = Math.round(post.estimatedWeightKg * ratePerKg);
  const estimatedPoints =
    viewer.role === "COLLECTOR"
      ? estimateCollectorPoints(
          estimatedValueBdt,
          viewer.lookup?.collectorPointsPerBdt ?? 0.5,
          viewer.lookup?.collectorBasePickupPoints ?? 0,
        )
      : estimateHouseholdPoints(
          post.estimatedWeightKg,
          ratePerKg,
          viewer.lookup?.householdPointsPerBdt ?? 1,
        );

  return {
    id: post.id,
    sellerId: post.sellerId,
    assignedCollectorId: post.assignedCollectorId,
    category: post.category,
    title: post.title,
    description: post.description,
    estimatedWeightKg: post.estimatedWeightKg,
    estimatedRateBdt: ratePerKg,
    estimatedValueBdt,
    estimatedPoints,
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
    recentComments,
    isOwner: post.sellerId === viewer.userId,
    isAssignedCollector: post.assignedCollectorId === viewer.userId,
    ...(unreadChatByPostId
      ? { unreadChatCount: unreadChatByPostId.get(post.id) ?? 0 }
      : {}),
  };
}
