import type { HubSummary, VehicleType } from "@/types/auth";

export type WasteCategory =
  | "PLASTIC"
  | "PAPER_CARDBOARD"
  | "METAL_IRON"
  | "GLASS"
  | "E_WASTE";

export type PostStatus =
  | "OPEN"
  | "COLLECTOR_ASSIGNED"
  | "PICKUP_IN_PROGRESS"
  | "COLLECTED"
  | "RECEIVED_AT_HUB"
  | "COMPLETED"
  | "CANCELLED";

export type DisputeStatus = "OPEN" | "RESOLVED";

export interface MarketRateItem {
  id: string;
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
  fixedRateBdt: number | null;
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
  vehicleType?: VehicleType | null;
}

export interface CollectionRecordItem {
  id: string;
  postId: string;
  collectorId: string;
  hubId: string | null;
  actualWeightKg: number;
  ratePerKgBdt: number;
  totalValueBdt: number;
  householdPointsAwarded: number;
  hubVerifiedWeightKg: number | null;
  collectorPointsAwarded: number;
  otpVerifiedAt: string;
  hubVerifiedAt: string | null;
  verifiedByAdminId: string | null;
  createdAt: string;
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
  assignedCollectorId: string | null;
  assignedHubId: string | null;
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
  pickupOtp?: string | null;
  claimedAt?: string | null;
  pickupStartedAt?: string | null;
  collectedAt?: string | null;
  hubVerifiedAt?: string | null;
  distanceKm?: number | null;
  estimatedRateBdt?: number;
  estimatedValueBdt?: number;
  estimatedHouseholdPoints?: number;
  estimatedCollectorPoints?: number;
  unreadChatCount?: number;
  createdAt: string;
  updatedAt: string;
  seller?: PartySummary;
  assignedCollector?: PartySummary | null;
  assignedHub?: HubSummary | null;
  collectionRecord?: CollectionRecordItem | null;
  ratings: RatingItem[];
  disputes: DisputeItem[];
}
