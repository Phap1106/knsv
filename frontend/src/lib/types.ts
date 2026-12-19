export interface UserQuotaInfo {
  freeRoomsLimit: number;
  roomsCreatedCount: number;
  roomsRemaining: number | null;
  freeAiLimit: number;
  aiCallsUsedCount: number;
  aiCallsRemaining: number | null;
}

export interface UserTrustProfile {
  completedDealsCount: number;
  openDisputesCount: number;
  ratingAvg?: number;
  ratingCount?: number;
  slaLateConfirmCount?: number;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  brandName: string;
  role?: 'USER' | 'ADMIN';
  accountStatus?: 'ACTIVE' | 'SUSPENDED';
  planTier: 'FREE' | 'PRO' | 'STUDIO';
  planSource?: 'DEFAULT' | 'PAID' | 'ADMIN_GRANT' | 'REFERRAL_REWARD';
  planGrantNote?: string | null;
  planExpiresAt: string | null;
  isUnlimited: boolean;
  referralCode?: string | null;
  commissionBalance?: number;
  totalCommissionEarned?: number;
  quota: UserQuotaInfo;
  bankBin: string;
  bankShortName: string;
  bankAccountNo: string | null;
  bankAccountName: string | null;
  paymentQrMode: 'DYNAMIC_VIETQR' | 'UPLOADED_QR';
  customQrUrl: string | null;
  paymentNote: string | null;
  isBankConfigured: boolean;
  trustProfile?: UserTrustProfile;
  userWebhookKey: string;
  personalSepayWebhookPath: string;
}

export type TaskAddonStatus =
  | 'NONE'
  | 'WAITING_FREELANCER'
  | 'NEGOTIATING'
  | 'PENDING'
  | 'CLIENT_REQUESTED'
  | 'APPROVED'
  | 'DECLINED';

export interface RoomAddonSummary {
  id: string;
  addonToken: string | null;
  createdByRole?: 'OWNER' | 'CLIENT';
  creationMode?: 'AI_ASSISTED' | 'MANUAL' | 'BOT_TAG';
  requestedItemSummary: string;
  addedDeliverable?: string | null;
  aiReason: string;
  suggestedFee: number;
  addedDeadlineDays?: number;
  addedFreeRevisions?: number;
  addonStatus: TaskAddonStatus;
  approvedContractVersion?: number | null;
  approvedAt: string | null;
}

export interface RoomTaskItem extends RoomAddonSummary {
  clientMessage: string;
  aiVerdict: string;
  createdAt: string;
}

export interface RoomMessageReplyPreview {
  id: string;
  senderRole: 'OWNER' | 'CLIENT' | 'BOT' | 'SYSTEM';
  senderName: string;
  contentPreview: string;
}

export interface RoomMessageItem {
  id: string;
  senderRole: 'OWNER' | 'CLIENT' | 'BOT' | 'SYSTEM';
  senderName: string;
  messageType: 'TEXT' | 'ADDON_PROPOSAL' | 'BOT_TASK_CAPTURED' | 'SYSTEM_EVENT';
  content: string;
  attachmentUrl?: string | null;
  botTriggerMode?: 'MENTION' | 'REPLY' | 'AUTO' | 'PROACTIVE' | null;
  replyTo?: RoomMessageReplyPreview | null;
  createdAt: string;
  addon: RoomAddonSummary | null;
}

export interface RoomParticipantItem {
  id: string;
  dealId: string;
  participantKey: string;
  displayName: string;
  ipAddress: string | null;
  userAgent: string | null;
  isBlocked: boolean;
  joinedAt: string;
  lastSeenAt: string;
}

export interface DeliverableTechnicalMeta {
  width?: number;
  height?: number;
  format?: string;
  zipFileCount?: number;
  zipEntries?: { name: string; sizeBytes: number }[];
  hasZeroByteFile?: boolean;
  isSuspiciousEmptyArchive?: boolean;
}

export interface DealDisputeItem {
  id: string;
  dealId: string;
  reporterName: string;
  issueType:
    | 'WRONG_DELIVERABLE'
    | 'CLIENT_REFINEMENT'
    | 'FORMAL_DISPUTE'
    | 'POST_PAYMENT_DISPUTE';
  reasonText: string;
  status: 'OPEN' | 'RESOLVED_FIXED' | 'RESOLVED_REFUNDED';
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}
