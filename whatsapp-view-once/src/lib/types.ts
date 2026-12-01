export type ContactStatus = "eligible" | "ineligible" | "opted_out";

export type RecipientStatus =
  | "pending"
  | "chat_opened"
  | "manually_confirmed_sent"
  | "replied"
  | "failed"
  | "skipped"
  | "opted_out";

export type CampaignStatus =
  | "draft"
  | "active"
  | "paused"
  | "stopped"
  | "cancelled"
  | "completed";

export type SessionMode = "supabase" | "cursor";

export interface Profile {
  id: string;
  businessName: string;
  defaultCountryCode: string;
  businessWhatsapp: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  id: string;
  ownerId: string;
  fullName: string;
  phoneE164: string;
  notes: string;
  status: ContactStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ContactGroup {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface GroupMember {
  groupId: string;
  contactId: string;
  ownerId: string;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  ownerId: string;
  contactId: string;
  source: string;
  consentedAt: string;
  notes: string;
  createdAt: string;
}

export interface OptOut {
  id: string;
  ownerId: string;
  contactId: string | null;
  phoneE164: string;
  reason: string;
  optedOutAt: string;
  createdAt: string;
}

export interface Campaign {
  id: string;
  ownerId: string;
  name: string;
  videoFilename: string;
  videoNote: string;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  pausedAt: string | null;
  stoppedAt: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
}

export interface CampaignRecipient {
  id: string;
  ownerId: string;
  campaignId: string;
  contactId: string;
  position: number;
  status: RecipientStatus;
  chatOpenedAt: string | null;
  manuallyConfirmedAt: string | null;
  repliedAt: string | null;
  failedAt: string | null;
  failureNote: string;
  skippedAt: string | null;
  skipReason: string;
  optedOutAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Database {
  profiles: Profile[];
  contacts: Contact[];
  groups: ContactGroup[];
  members: GroupMember[];
  consents: ConsentRecord[];
  optOuts: OptOut[];
  campaigns: Campaign[];
  recipients: CampaignRecipient[];
  logs: ActivityLog[];
}

export interface Session {
  userId: string;
  email: string;
  mode: SessionMode;
  simulated: boolean;
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ImportOutcome =
  | "eligible"
  | "ineligible"
  | "opted_out"
  | "duplicate"
  | "rejected";

export interface ClassifiedRow {
  line: number;
  fullName: string;
  phoneRaw: string;
  phoneE164: string | null;
  consentSource: string;
  consentDate: string;
  notes: string;
  groupName: string;
  outcome: ImportOutcome;
  message: string;
}

export interface AnalyticsSummary {
  totalContacts: number;
  eligible: number;
  optedOut: number;
  campaigns: number;
  pendingRecipients: number;
  manuallyCompletedSends: number;
  replies: number;
  chatsOpened: number;
  failed: number;
  skipped: number;
}

export interface ActivitySnapshot {
  chatsOpenedLastHour: number;
  manualConfirmsLastHour: number;
  chatsOpenedToday: number;
  manualConfirmsToday: number;
  warning: string | null;
  timeZone: string;
}
