import type { WasteCategory } from "@/types/marketplace";

export type PointTransactionType =
  | "EARN_HOUSEHOLD_SALE"
  | "EARN_COLLECTOR_DROPOFF"
  | "REDEEM_BENEFIT"
  | "REDEEM_REFUND"
  | "ADMIN_ADJUST";

export type BenefitType =
  | "CASH_BKASH"
  | "CASH_NAGAD"
  | "MOBILE_RECHARGE"
  | "VOUCHER"
  | "BILL_DISCOUNT"
  | "COLLECTOR_PERK";

export type BenefitTargetRole = "ALL" | "HOUSEHOLD" | "COLLECTOR";

export type RedemptionStatus = "PENDING" | "APPROVED" | "FULFILLED" | "REJECTED";

export interface RewardConfigItem {
  id: string;
  householdPointsPerBdt: number;
  collectorPointsPerBdt: number;
  collectorPointsPerKg: number;
  collectorBasePickupPoints: number;
  updatedAt: string;
}

export interface PointTransactionItem {
  id: string;
  userId: string;
  type: PointTransactionType;
  points: number;
  balanceAfter: number;
  postId: string | null;
  redemptionId: string | null;
  description: string;
  createdAt: string;
}

export interface RewardBenefitItem {
  id: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  benefitType: BenefitType;
  pointsRequired: number;
  monetaryValueBdt: number | null;
  targetRole: BenefitTargetRole;
  stock: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RewardRedemptionItem {
  id: string;
  userId: string;
  benefitId: string;
  pointsSpent: number;
  status: RedemptionStatus;
  payoutAccount: string | null;
  adminNote: string | null;
  processedByAdminId: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  benefit: {
    id: string;
    titleEn: string;
    titleBn: string;
    benefitType: BenefitType;
    monetaryValueBdt: number | null;
  };
  user?: {
    id: string;
    fullName: string;
    phone: string;
    role: string;
  };
}

export interface HubInventoryItem {
  id: string;
  hubId: string;
  category: WasteCategory;
  availableWeightKg: number;
  totalCollectedKg: number;
  totalSoldKg: number;
  updatedAt: string;
}

export interface HubDetailItem {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number | null;
  lng: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  inventory: HubInventoryItem[];
  collectorCount?: number;
}

export interface BulkSaleBatchItem {
  id: string;
  hubId: string;
  category: WasteCategory;
  buyerName: string;
  buyerContact: string;
  weightSoldKg: number;
  pricePerKgBdt: number;
  totalRevenueBdt: number;
  notes: string | null;
  soldByAdminId: string;
  soldAt: string;
  hub?: {
    id: string;
    name: string;
    area: string;
  };
  soldByAdmin?: {
    id: string;
    fullName: string;
  };
}
