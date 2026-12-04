import type { UserRole } from "@/types/auth";
import type { BidStatus, PostStatus, WasteCategory } from "@/types/marketplace";

export type BidMessageKind = "TEXT" | "SYSTEM";

export interface BidChatParticipant {
  id: string;
  displayName: string;
  businessName: string | null;
  role: UserRole;
  isVerified: boolean;
  ratingAvg: number;
  ratingCount: number;
  initials: string;
  avatarUrl: string | null;
  avatarColor: { bg: string; text: string };
  phone: string;
}

export interface BidChatMessageItem {
  id: string;
  bidId: string;
  senderId: string;
  body: string;
  kind: BidMessageKind;
  readAt: string | null;
  createdAt: string;
  isMine: boolean;
  senderName: string;
}

export interface BidChatThreadContext {
  bidId: string;
  postId: string;
  bidStatus: BidStatus;
  postStatus: PostStatus;
  pricePerKg: number;
  estimatedTotalBdt: number;
  pickupEta: string | null;
  bidNote: string | null;
  canSend: boolean;
  readOnlyReason: string | null;
  contactSharingUnlocked: boolean;
  viewerIsSeller: boolean;
  post: {
    id: string;
    title: string;
    category: WasteCategory;
    estimatedWeightKg: number;
    area: string;
    address: string;
    pickupWindow: string;
    photo: string | null;
  };
  counterpart: BidChatParticipant;
}

export interface ChatThreadSummary {
  bidId: string;
  postId: string;
  bidStatus: BidStatus;
  postStatus: PostStatus;
  pricePerKg: number;
  estimatedTotalBdt: number;
  pickupEta: string | null;
  canSend: boolean;
  unreadCount: number;
  updatedAt: string;
  post: {
    id: string;
    title: string;
    category: WasteCategory;
    estimatedWeightKg: number;
    area: string;
    photo: string | null;
  };
  counterpart: BidChatParticipant;
  lastMessage: {
    id: string;
    body: string;
    kind: BidMessageKind;
    senderId: string;
    createdAt: string;
    readAt: string | null;
  } | null;
}
