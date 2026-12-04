export type WasteCategory =
  | "PLASTIC"
  | "PAPER_CARDBOARD"
  | "METAL_IRON"
  | "GLASS"
  | "E_WASTE";

export type PostStatus =
  | "OPEN"
  | "BID_ACCEPTED"
  | "PICKUP_IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type BidStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";

export type PaymentMethod = "CASH" | "BKASH" | "NAGAD";

export type DisputeStatus = "OPEN" | "RESOLVED";

export interface MarketRateItem {
  id: string;
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
  unit: string;
  updatedAt: string;
}

export interface PartySummary {
  id: string;
  fullName: string;
  phone: string;
  area: string;
  ratingAvg: number;
  ratingCount: number;
  businessName?: string | null;
  verificationStatus?: string | null;
}

export interface BidItem {
  id: string;
  postId: string;
  recyclerId: string;
  pricePerKg: number;
  estimatedTotalBdt: number;
  note: string | null;
  pickupEta: string | null;
  status: BidStatus;
  createdAt: string;
  updatedAt: string;
  unreadChatCount?: number;
  lastMessagePreview?: {
    body: string;
    createdAt: string;
    senderId: string;
  } | null;
  recycler?: PartySummary;
}

export interface PickupTransactionItem {
  id: string;
  postId: string;
  bidId: string;
  actualWeightKg: number;
  pricePerKg: number;
  totalAmountBdt: number;
  paymentMethod: PaymentMethod;
  otpVerifiedAt: string;
  completedAt: string;
}

export interface RatingItem {
  id: string;
  postId: string;
  fromUserId: string;
  toUserId: string;
  score: number;
  comment: string | null;
  createdAt: string;
}

export interface DisputeItem {
  id: string;
  postId: string;
  reporterId: string;
  reason: string;
  details: string;
  status: DisputeStatus;
  createdAt: string;
  reporter?: {
    id: string;
    fullName: string;
    phone: string;
    role: string;
  };
  post?: {
    id: string;
    title: string;
    category: WasteCategory;
    area: string;
    status: PostStatus;
  };
}

export interface WastePostItem {
  id: string;
  sellerId: string;
  category: WasteCategory;
  title: string;
  description: string;
  estimatedWeightKg: number;
  photos: string[];
  address: string;
  area: string;
  lat: number | null;
  lng: number | null;
  pickupWindow: string;
  status: PostStatus;
  acceptedBidId: string | null;
  pickupOtp?: string | null;
  distanceKm?: number | null;
  createdAt: string;
  updatedAt: string;
  seller?: PartySummary;
  bids: BidItem[];
  acceptedBid?: BidItem | null;
  transaction?: PickupTransactionItem | null;
  ratings: RatingItem[];
  disputes: DisputeItem[];
}
