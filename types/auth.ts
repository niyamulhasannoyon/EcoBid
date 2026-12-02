export type UserRole = "HOUSEHOLD" | "RECYCLER";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface RecyclerProfile {
  businessName: string;
  serviceRadiusKm: number;
  verificationStatus: VerificationStatus;
}

export interface User {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  area: string;
  role: UserRole;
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
}
