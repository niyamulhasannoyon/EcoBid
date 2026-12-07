export type UserRole = "HOUSEHOLD" | "COLLECTOR" | "ADMIN";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type VehicleType = "VAN" | "RICKSHAW_VAN" | "PICKUP_TRUCK" | "ON_FOOT";

export interface HubSummary {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number | null;
  lng: number | null;
  isActive?: boolean;
}

export interface CollectorProfile {
  businessName: string;
  nidNumber?: string;
  nidPhotoUrl?: string | null;
  serviceRadiusKm: number;
  assignedHubId?: string | null;
  assignedHub?: HubSummary | null;
  vehicleType: VehicleType;
  isAvailable: boolean;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
}

export interface User {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  avatarUrl?: string | null;
  area: string;
  lat: number | null;
  lng: number | null;
  role: UserRole;
  ratingAvg: number;
  ratingCount: number;
  rewardPoints: number;
  lifetimePointsEarned: number;
  isSuspended?: boolean;
  commentBannedUntil?: string | null;
  collectorProfile?: CollectorProfile | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export interface AuthResponse {
  user: User;
  token: string;
}
