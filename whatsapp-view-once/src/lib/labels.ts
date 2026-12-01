import type { CampaignStatus, ContactStatus, RecipientStatus } from "@/lib/types";

export const RECIPIENT_LABEL: Record<RecipientStatus, string> = {
  pending: "Pending",
  chat_opened: "Chat opened",
  manually_confirmed_sent: "Manually confirmed sent",
  replied: "Replied",
  failed: "Failed",
  skipped: "Skipped",
  opted_out: "Opted out",
};

export const CAMPAIGN_LABEL: Record<CampaignStatus, string> = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  stopped: "Emergency stop",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const CONTACT_LABEL: Record<ContactStatus, string> = {
  eligible: "Eligible",
  ineligible: "Needs consent",
  opted_out: "Opted out",
};

export const ACTION_LABEL: Record<string, string> = {
  contact_created: "Contact created",
  contact_updated: "Contact updated",
  contact_deleted: "Contact deleted",
  contacts_imported: "Contacts imported",
  consent_recorded: "Consent recorded",
  opt_out_recorded: "Opt-out recorded",
  group_created: "Group created",
  group_updated: "Group updated",
  group_deleted: "Group deleted",
  group_members_updated: "Group members updated",
  campaign_created: "Campaign created",
  campaign_paused: "Campaign paused",
  campaign_resumed: "Campaign resumed",
  campaign_cancelled: "Campaign cancelled",
  campaign_emergency_stop: "Emergency stop",
  campaign_completed: "Campaign completed",
  chat_opened: "WhatsApp chat opened",
  chat_link_opened_again: "WhatsApp chat opened again",
  manual_confirm_sent: "Operator confirmed a send",
  reply_recorded: "Reply recorded",
  recipient_failed: "Recipient marked failed",
  recipient_skipped: "Recipient skipped",
  settings_updated: "Settings updated",
  sample_loaded: "Sample contacts loaded",
  preview_started: "Local preview started",
};
