import type { UserRole } from "@/types/auth";
import type { BidStatus, PostStatus, WasteCategory } from "@/types/marketplace";

export type FeedSort = "newest" | "relevance" | "nearby" | "engaged" | "weight";
export type FeedStatusFilter = "ALL" | "OPEN" | "SOLD";
export type CommentSort = "newest" | "top";
export type CommentStatus = "VISIBLE" | "HIDDEN" | "DELETED";
export type ReportTargetType = "POST" | "COMMENT";
export type ReportReason =
  | "SPAM"
  | "CONTACT_LEAK"
  | "INAPPROPRIATE"
  | "FRAUD_OR_SCAM"
  | "HARASSMENT"
  | "MISLEADING"
  | "OTHER";
export type ReportStatus = "OPEN" | "DISMISSED" | "ACTIONED";
export type NotificationType =
  | "POST_COMMENTED"
  | "COMMENT_REPLIED"
  | "POST_LIKED"
  | "NEW_BID"
  | "BID_ACCEPTED"
  | "POST_SOLD"
  | "MODERATION_WARNING"
  | "NEW_BID_MESSAGE";

export interface CommunitySellerSummary {
  id: string;
  displayName: string;
  area: string;
  ratingAvg: number;
  ratingCount: number;
  initials: string;
  avatarUrl?: string | null;
  avatarColor: { bg: string; text: string };
}

export interface CommunityCommentAuthor {
  id: string;
  displayName: string;
  role: UserRole;
  isVerifiedRecycler: boolean;
  businessName: string | null;
  initials: string;
  avatarUrl?: string | null;
  avatarColor: { bg: string; text: string };
}

export interface CommunityPostLiker extends CommunityCommentAuthor {
  likedAt: string;
}

export interface CommunityCommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  status: CommentStatus;
  likeCount: number;
  viewerHasLiked: boolean;
  createdAt: string;
  editedAt: string | null;
  replyCount: number;
  replies?: CommunityCommentItem[];
  author: CommunityCommentAuthor;
  canEdit: boolean;
  canDelete: boolean;
}

export interface CommunityBidSummary {
  count: number;
  topPricePerKg: number | null;
  unreadChatCount?: number;
}

export interface CommunityMyBid {
  id: string;
  pricePerKg: number;
  estimatedTotalBdt: number;
  note: string | null;
  pickupEta: string | null;
  status: BidStatus;
  createdAt: string;
  updatedAt: string;
  unreadChatCount?: number;
}

export interface CommunityPostItem {
  id: string;
  sellerId: string;
  category: WasteCategory;
  title: string;
  description: string;
  estimatedWeightKg: number;
  photos: string[];
  area: string;
  pickupWindow: string;
  status: PostStatus;
  distanceKm: number | null;
  createdAt: string;
  updatedAt: string;
  likeCount: number;
  commentCount: number;
  viewerHasLiked: boolean;
  viewerHasSaved: boolean;
  seller: CommunitySellerSummary;
  bidSummary: CommunityBidSummary;
  myBid: CommunityMyBid | null;
  recentComments: CommunityCommentItem[];
  isOwner: boolean;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  postId: string | null;
  bidId?: string | null;
  commentId: string | null;
  readAt: string | null;
  createdAt: string;
  actorDisplayName: string | null;
  postTitle: string | null;
}

export interface ContentReportItem {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  reporter: {
    id: string;
    fullName: string;
    role: UserRole;
  };
  targetPreview: {
    exists: boolean;
    postId: string | null;
    titleOrSnippet: string;
    authorId: string | null;
    authorName: string | null;
    authorSuspended: boolean;
    isHidden: boolean;
  };
}

export interface AnonymizedTeaserItem {
  id: string;
  category: WasteCategory;
  title: string;
  area: string;
  estimatedWeightKg: number;
  pickupWindow: string;
  topPricePerKg: number | null;
  bidCount: number;
  likeCount: number;
  commentCount: number;
  createdAt: string;
}
