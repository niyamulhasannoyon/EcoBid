import type {
  DisputeItem,
  MarketRateItem,
  PaymentMethod,
  PostStatus,
  WasteCategory,
} from "@/types/marketplace";

export type AdminSection =
  | "overview"
  | "recyclers"
  | "posts"
  | "community"
  | "reports"
  | "disputes"
  | "resets"
  | "users"
  | "rates"
  | "audit";

export interface AdminRecyclerRecord {
  id: string;
  userId: string;
  businessName: string;
  nidNumber: string;
  nidPhotoUrl: string | null;
  serviceRadiusKm: number;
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
  cancelledPosts: number;
  completedPickups: number;
  hiddenPosts: number;
  totalVolumeKg: number;
  totalGmvBdt: number;
  totalUsers: number;
  householdCount: number;
  recyclerCount: number;
  verifiedRecyclers: number;
  pendingRecyclers: number;
  suspendedUsers: number;
  mutedUsers: number;
  openDisputes: number;
  pendingResets: number;
  openReports: number;
  totalComments: number;
  hiddenComments: number;
  totalPostLikes: number;
  totalCommentLikes: number;
  totalBids: number;
}

export interface CategoryBreakdownItem {
  category: WasteCategory;
  postCount: number;
  completedCount: number;
  totalWeightKg: number;
  totalAmountBdt: number;
}

export interface RecentTransactionItem {
  id: string;
  postId: string;
  postTitle: string;
  category: WasteCategory;
  area: string;
  sellerName: string;
  recyclerName: string;
  actualWeightKg: number;
  pricePerKg: number;
  totalAmountBdt: number;
  paymentMethod: PaymentMethod;
  completedAt: string;
}

export interface AdminOverviewResponse {
  recyclers: AdminRecyclerRecord[];
  rates: MarketRateItem[];
  disputes: DisputeItem[];
  passwordResets: PasswordResetRecord[];
  stats: AdminStats;
  categoryBreakdown: CategoryBreakdownItem[];
  recentTransactions: RecentTransactionItem[];
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  area: string;
  role: "HOUSEHOLD" | "RECYCLER" | "ADMIN";
  ratingAvg: number;
  ratingCount: number;
  isSuspended?: boolean;
  commentBannedUntil?: string | null;
  createdAt: string;
  recycler: {
    id: string;
    businessName: string;
    verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
    serviceRadiusKm: number;
  } | null;
  _count: {
    wastePosts: number;
    bids: number;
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
  acceptedBid: {
    id: string;
    pricePerKg: number;
    estimatedTotalBdt: number;
    recycler: {
      id: string;
      fullName: string;
      phone: string;
      recycler: { businessName: string } | null;
    };
  } | null;
  transaction: {
    id: string;
    actualWeightKg: number;
    totalAmountBdt: number;
    paymentMethod: PaymentMethod;
    completedAt: string;
  } | null;
  bidCount: number;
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
  role: "HOUSEHOLD" | "RECYCLER" | "ADMIN";
  ratingAvg: number;
  ratingCount: number;
  isSuspended: boolean;
  commentBannedUntil: string | null;
  createdAt: string;
  updatedAt: string;
  recycler: {
    id: string;
    businessName: string;
    nidNumber: string;
    nidPhotoUrl: string | null;
    serviceRadiusKm: number;
    verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
    verifiedAt: string | null;
  } | null;
  counts: {
    wastePosts: number;
    bids: number;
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
  recentBids: Array<{
    id: string;
    pricePerKg: number;
    estimatedTotalBdt: number;
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
    createdAt: string;
    post: { id: string; title: string; status: PostStatus };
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
    role: "HOUSEHOLD" | "RECYCLER" | "ADMIN";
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
    role: "HOUSEHOLD" | "RECYCLER" | "ADMIN";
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
