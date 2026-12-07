import type { VehicleType } from "@/types/auth";
import type {
  DisputeItem,
  MarketRateItem,
  PostStatus,
  WasteCategory,
} from "@/types/marketplace";

export type AdminSection =
  | "overview"
  | "collectors"
  | "hubs"
  | "rewards"
  | "posts"
  | "community"
  | "reports"
  | "disputes"
  | "resets"
  | "users"
  | "rates"
  | "audit";

export interface AdminCollectorRecord {
  id: string;
  userId: string;
  businessName: string;
  nidNumber: string;
  nidPhotoUrl: string | null;
  serviceRadiusKm: number;
  assignedHubId: string | null;
  assignedHub: { id: string; name: string; area: string } | null;
  vehicleType: VehicleType;
  isAvailable: boolean;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone: string;
    email: string;
    area: string;
    ratingAvg: number;
    ratingCount: number;
    rewardPoints: number;
    createdAt?: string;
  };
}

export interface PasswordResetRecord {
  id: string;
  identifier: string;
  status: "PENDING" | "HANDLED";
  createdAt: string;
}

export interface AdminStats {
  totalPosts: number;
  openPosts: number;
  activePickups: number;
  pendingHubIntake: number;
  cancelledPosts: number;
  completedPickups: number;
  totalCollections: number;
  hiddenPosts: number;
  totalVolumeKg: number;
  totalValueBdt: number;
  totalHubStockKg: number;
  totalBulkSalesCount: number;
  totalBulkSalesKg: number;
  totalBulkRevenueBdt: number;
  totalPointsIssued: number;
  totalPointsRedeemed: number;
  pendingRedemptions: number;
  totalUsers: number;
  householdCount: number;
  collectorCount: number;
  verifiedCollectors: number;
  pendingCollectors: number;
  suspendedUsers: number;
  mutedUsers: number;
  openDisputes: number;
  pendingResets: number;
  openReports: number;
  totalComments: number;
  hiddenComments: number;
  totalPostLikes: number;
  totalCommentLikes: number;
}

export interface CategoryBreakdownItem {
  category: WasteCategory;
  postCount: number;
  completedCount: number;
  totalWeightKg: number;
  totalAmountBdt: number;
  hubAvailableKg: number;
}

export interface RecentCollectionItem {
  id: string;
  postId: string;
  postTitle: string;
  postStatus: PostStatus;
  category: WasteCategory;
  area: string;
  sellerName: string;
  collectorName: string;
  hubName: string | null;
  actualWeightKg: number;
  hubVerifiedWeightKg: number | null;
  ratePerKgBdt: number;
  totalValueBdt: number;
  householdPointsAwarded: number;
  collectorPointsAwarded: number;
  createdAt: string;
}

export interface AdminOverviewResponse {
  collectors: AdminCollectorRecord[];
  rates: MarketRateItem[];
  disputes: DisputeItem[];
  passwordResets: PasswordResetRecord[];
  stats: AdminStats;
  categoryBreakdown: CategoryBreakdownItem[];
  recentCollections: RecentCollectionItem[];
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  area: string;
  role: "HOUSEHOLD" | "COLLECTOR" | "ADMIN";
  ratingAvg: number;
  ratingCount: number;
  rewardPoints?: number;
  isSuspended?: boolean;
  commentBannedUntil?: string | null;
  createdAt: string;
  collector: {
    id: string;
    businessName: string;
    verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
    serviceRadiusKm: number;
    assignedHubId?: string | null;
  } | null;
  _count: {
    wastePosts: number;
    assignedPickups: number;
    disputes: number;
    postComments?: number;
    postLikes?: number;
  };
}

export interface AdminPostRecord {
  id: string;
  title: string;
  description: string;
  category: WasteCategory;
  estimatedWeightKg: number;
  area: string;
  address: string;
  pickupWindow: string;
  status: PostStatus;
  isHidden: boolean;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  photos: string[];
  createdAt: string;
  seller: {
    id: string;
    fullName: string;
    phone: string;
    area: string;
  };
  assignedCollector: {
    id: string;
    fullName: string;
    phone: string;
    collector: { businessName: string } | null;
  } | null;
  assignedHub: {
    id: string;
    name: string;
    area: string;
  } | null;
  collectionRecord: {
    id: string;
    actualWeightKg: number;
    hubVerifiedWeightKg: number | null;
    ratePerKgBdt: number;
    totalValueBdt: number;
    householdPointsAwarded: number;
    collectorPointsAwarded: number;
    otpVerifiedAt: string;
    hubVerifiedAt: string | null;
  } | null;
  disputeCount: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminUserDetail {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  avatarUrl: string | null;
  area: string;
  lat: number | null;
  lng: number | null;
  role: "HOUSEHOLD" | "COLLECTOR" | "ADMIN";
  ratingAvg: number;
  ratingCount: number;
  rewardPoints?: number;
  lifetimePointsEarned?: number;
  isSuspended: boolean;
  commentBannedUntil: string | null;
  createdAt: string;
  updatedAt: string;
  collector: {
    id: string;
    businessName: string;
    nidNumber: string;
    nidPhotoUrl: string | null;
    serviceRadiusKm: number;
    assignedHubId: string | null;
    vehicleType: VehicleType;
    verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
    verifiedAt: string | null;
  } | null;
  counts: {
    wastePosts: number;
    assignedPickups: number;
    postComments: number;
    postLikes: number;
    commentLikes: number;
    postSaves: number;
    disputes: number;
    contentReports: number;
    ratingsGiven: number;
    ratingsReceived: number;
  };
  recentPosts: Array<{
    id: string;
    title: string;
    category: WasteCategory;
    status: PostStatus;
    isHidden: boolean;
    estimatedWeightKg: number;
    likeCount: number;
    commentCount: number;
    createdAt: string;
  }>;
  recentComments: Array<{
    id: string;
    body: string;
    status: "VISIBLE" | "HIDDEN" | "DELETED";
    likeCount: number;
    createdAt: string;
    post: { id: string; title: string };
  }>;
  recentPickups: Array<{
    id: string;
    title: string;
    status: PostStatus;
    estimatedWeightKg: number;
    createdAt: string;
  }>;
  recentLikes: Array<{
    id: string;
    createdAt: string;
    post: { id: string; title: string };
  }>;
}

export interface AdminCommentRecord {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  status: "VISIBLE" | "HIDDEN" | "DELETED";
  likeCount: number;
  replyCount: number;
  editedAt: string | null;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    phone: string;
    role: "HOUSEHOLD" | "COLLECTOR" | "ADMIN";
    isSuspended: boolean;
    commentBannedUntil: string | null;
  };
  post: {
    id: string;
    title: string;
    category: WasteCategory;
    isHidden: boolean;
  };
}

export interface AdminLikeRecord {
  id: string;
  type: "POST" | "COMMENT";
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone: string;
    role: "HOUSEHOLD" | "COLLECTOR" | "ADMIN";
  };
  target: {
    id: string;
    postId: string;
    label: string;
  };
}

export interface AdminAuditLogRecord {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  admin: {
    id: string;
    fullName: string;
    email: string;
  };
}
