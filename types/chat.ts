import type { UserRole } from "@/types/auth";
import type { PostStatus, WasteCategory } from "@/types/marketplace";

export type PickupMessageKind = "TEXT" | "SYSTEM";

export interface PickupChatParticipant {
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

export interface PickupChatMessageItem {
  id: string;
  postId: string;
  senderId: string;
  body: string;
  kind: PickupMessageKind;
  readAt: string | null;
  createdAt: string;
  isMine: boolean;
  senderName: string;
}

export interface PickupChatThreadContext {
  postId: string;
  postStatus: PostStatus;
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
  counterpart: PickupChatParticipant;
}

export interface ChatThreadSummary {
  postId: string;
  postStatus: PostStatus;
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
  counterpart: PickupChatParticipant;
  lastMessage: {
    id: string;
    body: string;
    kind: PickupMessageKind;
    senderId: string;
    createdAt: string;
    readAt: string | null;
  } | null;
}
