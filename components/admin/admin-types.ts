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
  | "reports"
  | "disputes"
  | "resets"
  | "users"
  | "rates";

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
  totalVolumeKg: number;
  totalGmvBdt: number;
  totalUsers: number;
  householdCount: number;
  recyclerCount: number;
  verifiedRecyclers: number;
  pendingRecyclers: number;
  openDisputes: number;
  pendingResets: number;
  openReports: number;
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
