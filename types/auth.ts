export type UserRole = "HOUSEHOLD" | "RECYCLER" | "ADMIN";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface RecyclerProfile {
  businessName: string;
  nidNumber?: string;
  nidPhotoUrl?: string | null;
  serviceRadiusKm: number;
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
  isSuspended?: boolean;
  commentBannedUntil?: string | null;
  recyclerProfile?: RecyclerProfile | null;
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
