import { summarize } from "@/lib/analytics";
import { activitySnapshot } from "@/lib/activity";
import { consentDay } from "@/lib/dates";
import { eligibilityFor } from "@/lib/eligibility";
import type {
  ActivitySnapshot,
  AnalyticsSummary,
  Campaign,
  CampaignRecipient,
  Contact,
  ContactGroup,
  Database,
  Profile,
} from "@/lib/types";

export interface ContactView {
  contact: Contact;
  status: Contact["status"];
  reason: string;
  consentSource: string | null;
  consentDay: string | null;
  groupNames: string[];
}

export interface QueueRow {
  recipient: CampaignRecipient;
  contact: Contact;
  consentSource: string | null;
  consentDay: string | null;
  reason: string;
}

export interface CampaignSummary {
  campaign: Campaign;
  total: number;
  pending: number;
  chatOpened: number;
  confirmed: number;
  replied: number;
  failed: number;
  skipped: number;
  optedOut: number;
}

function owned<T extends { ownerId: string }>(rows: T[], ownerId: string): T[] {
  return rows.filter((row) => row.ownerId === ownerId);
}

export function ownerProfile(db: Database, ownerId: string): Profile | null {
  return db.profiles.find((profile) => profile.id === ownerId) ?? null;
}

export function contactViews(db: Database, ownerId: string): ContactView[] {
  const groups = owned(db.groups, ownerId);
  return owned(db.contacts, ownerId)
    .map((contact) => {
      const result = eligibilityFor(contact, db.consents, db.optOuts);
      const names = db.members
        .filter((member) => member.contactId === contact.id && member.ownerId === ownerId)
        .map((member) => groups.find((group) => group.id === member.groupId)?.name)
        .filter((name): name is string => Boolean(name))
        .sort((a, b) => a.localeCompare(b));
      return {
        contact,
        status: result.status,
        reason: result.reason,
        consentSource: result.consent?.source ?? null,
        consentDay: result.consent ? consentDay(result.consent.consentedAt) : null,
        groupNames: names,
      };
    })
    .sort((a, b) => a.contact.fullName.localeCompare(b.contact.fullName));
}

export function groupsFor(db: Database, ownerId: string): Array<ContactGroup & { memberCount: number }> {
  return owned(db.groups, ownerId)
    .map((group) => ({
      ...group,
      memberCount: db.members.filter((member) => member.groupId === group.id).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function memberIds(db: Database, groupId: string): string[] {
  return db.members.filter((member) => member.groupId === groupId).map((member) => member.contactId);
}

export function campaignSummaries(db: Database, ownerId: string): CampaignSummary[] {
  return owned(db.campaigns, ownerId)
    .map((campaign) => {
      const recipients = db.recipients.filter((recipient) => recipient.campaignId === campaign.id);
      return {
        campaign,
        total: recipients.length,
        pending: recipients.filter((recipient) => recipient.status === "pending").length,
        chatOpened: recipients.filter((recipient) => recipient.status === "chat_opened").length,
        confirmed: recipients.filter((recipient) => recipient.manuallyConfirmedAt).length,
        replied: recipients.filter((recipient) => recipient.status === "replied").length,
        failed: recipients.filter((recipient) => recipient.status === "failed").length,
        skipped: recipients.filter((recipient) => recipient.status === "skipped").length,
        optedOut: recipients.filter((recipient) => recipient.status === "opted_out").length,
      };
    })
    .sort((a, b) => b.campaign.createdAt.localeCompare(a.campaign.createdAt));
}

export function queueRows(db: Database, ownerId: string, campaignId: string): QueueRow[] {
  return db.recipients
    .filter((recipient) => recipient.ownerId === ownerId && recipient.campaignId === campaignId)
    .sort((a, b) => a.position - b.position)
    .flatMap((recipient) => {
      const contact = db.contacts.find((item) => item.id === recipient.contactId && item.ownerId === ownerId);
      if (!contact) return [];
      const result = eligibilityFor(contact, db.consents, db.optOuts);
      return [
        {
          recipient,
          contact,
          consentSource: result.consent?.source ?? null,
          consentDay: result.consent ? consentDay(result.consent.consentedAt) : null,
          reason: result.reason,
        },
      ];
    });
}

export function currentQueueRow(rows: QueueRow[]): QueueRow | null {
  return rows.find((row) => row.recipient.status === "pending" || row.recipient.status === "chat_opened") ?? null;
}

export function workspaceMetrics(db: Database, ownerId: string, now: Date): {
  analytics: AnalyticsSummary;
  activity: ActivitySnapshot;
} {
  return {
    analytics: summarize(db, ownerId),
    activity: activitySnapshot(owned(db.logs, ownerId), now),
  };
}

export function recentLogs(db: Database, ownerId: string, limit = 12) {
  return owned(db.logs, ownerId)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
