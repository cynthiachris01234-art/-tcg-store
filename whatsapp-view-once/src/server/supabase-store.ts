import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyDatabase } from "@/lib/engine";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ActivityLog,
  Campaign,
  CampaignRecipient,
  ConsentRecord,
  Contact,
  ContactGroup,
  Database,
  GroupMember,
  OptOut,
  Profile,
} from "@/lib/types";

type Row = Record<string, unknown>;

function text(value: unknown, fallback = ""): string {
  return value == null ? fallback : String(value);
}

function nullable(value: unknown): string | null {
  return value == null || value === "" ? null : String(value);
}

async function rows(supabase: SupabaseClient, table: string, column: string, ownerId: string): Promise<Row[]> {
  const { data, error } = await supabase.from(table).select("*").eq(column, ownerId);
  if (error) throw new Error(error.message);
  return (data ?? []) as Row[];
}

function profileFrom(row: Row): Profile {
  return {
    id: text(row.id),
    businessName: text(row.business_name),
    defaultCountryCode: text(row.default_country_code),
    businessWhatsapp: text(row.business_whatsapp),
    displayName: text(row.display_name),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function contactFrom(row: Row): Contact {
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    fullName: text(row.full_name),
    phoneE164: text(row.phone_e164),
    notes: text(row.notes),
    status: text(row.status) as Contact["status"],
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function groupFrom(row: Row): ContactGroup {
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    name: text(row.name),
    description: text(row.description),
    createdAt: text(row.created_at),
  };
}

function memberFrom(row: Row): GroupMember {
  return {
    groupId: text(row.group_id),
    contactId: text(row.contact_id),
    ownerId: text(row.owner_id),
    createdAt: text(row.created_at),
  };
}

function consentFrom(row: Row): ConsentRecord {
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    contactId: text(row.contact_id),
    source: text(row.source),
    consentedAt: text(row.consented_at),
    notes: text(row.notes),
    createdAt: text(row.created_at),
  };
}

function optOutFrom(row: Row): OptOut {
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    contactId: nullable(row.contact_id),
    phoneE164: text(row.phone_e164),
    reason: text(row.reason),
    optedOutAt: text(row.opted_out_at),
    createdAt: text(row.created_at),
  };
}

function campaignFrom(row: Row): Campaign {
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    name: text(row.name),
    videoFilename: text(row.video_filename),
    videoNote: text(row.video_note),
    status: text(row.status) as Campaign["status"],
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
    pausedAt: nullable(row.paused_at),
    stoppedAt: nullable(row.stopped_at),
    cancelledAt: nullable(row.cancelled_at),
    completedAt: nullable(row.completed_at),
  };
}

function recipientFrom(row: Row): CampaignRecipient {
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    campaignId: text(row.campaign_id),
    contactId: text(row.contact_id),
    position: Number(row.position),
    status: text(row.status) as CampaignRecipient["status"],
    chatOpenedAt: nullable(row.chat_opened_at),
    manuallyConfirmedAt: nullable(row.manually_confirmed_at),
    repliedAt: nullable(row.replied_at),
    failedAt: nullable(row.failed_at),
    failureNote: text(row.failure_note),
    skippedAt: nullable(row.skipped_at),
    skipReason: text(row.skip_reason),
    optedOutAt: nullable(row.opted_out_at),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function logFrom(row: Row): ActivityLog {
  const metadata = row.metadata;
  return {
    id: text(row.id),
    ownerId: text(row.owner_id),
    action: text(row.action),
    entityType: text(row.entity_type),
    entityId: nullable(row.entity_id),
    metadata: metadata && typeof metadata === "object" && !Array.isArray(metadata) ? (metadata as Record<string, unknown>) : {},
    createdAt: text(row.created_at),
  };
}

async function client(): Promise<SupabaseClient> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export async function loadSupabaseDatabase(ownerId: string): Promise<Database> {
  const supabase = await client();
  const [profiles, contacts, groups, members, consents, optOuts, campaigns, recipients, logs] = await Promise.all([
    rows(supabase, "profiles", "id", ownerId),
    rows(supabase, "contacts", "owner_id", ownerId),
    rows(supabase, "contact_groups", "owner_id", ownerId),
    rows(supabase, "contact_group_members", "owner_id", ownerId),
    rows(supabase, "consent_records", "owner_id", ownerId),
    rows(supabase, "opt_outs", "owner_id", ownerId),
    rows(supabase, "campaigns", "owner_id", ownerId),
    rows(supabase, "campaign_recipients", "owner_id", ownerId),
    rows(supabase, "activity_logs", "owner_id", ownerId),
  ]);
  return {
    profiles: profiles.map(profileFrom),
    contacts: contacts.map(contactFrom),
    groups: groups.map(groupFrom),
    members: members.map(memberFrom),
    consents: consents.map(consentFrom),
    optOuts: optOuts.map(optOutFrom),
    campaigns: campaigns.map(campaignFrom),
    recipients: recipients.map(recipientFrom),
    logs: logs.map(logFrom),
  };
}

function profileRow(profile: Profile): Row {
  return {
    id: profile.id,
    business_name: profile.businessName,
    default_country_code: profile.defaultCountryCode,
    business_whatsapp: profile.businessWhatsapp,
    display_name: profile.displayName,
    created_at: profile.createdAt,
    updated_at: profile.updatedAt,
  };
}

function contactRow(contact: Contact): Row {
  return {
    id: contact.id,
    owner_id: contact.ownerId,
    full_name: contact.fullName,
    phone_e164: contact.phoneE164,
    notes: contact.notes,
    status: contact.status,
    created_at: contact.createdAt,
    updated_at: contact.updatedAt,
  };
}

function groupRow(group: ContactGroup): Row {
  return {
    id: group.id,
    owner_id: group.ownerId,
    name: group.name,
    description: group.description,
    created_at: group.createdAt,
  };
}

function memberRow(member: GroupMember): Row {
  return {
    group_id: member.groupId,
    contact_id: member.contactId,
    owner_id: member.ownerId,
    created_at: member.createdAt,
  };
}

function consentRow(consent: ConsentRecord): Row {
  return {
    id: consent.id,
    owner_id: consent.ownerId,
    contact_id: consent.contactId,
    source: consent.source,
    consented_at: consent.consentedAt,
    notes: consent.notes,
    created_at: consent.createdAt,
  };
}

function optOutRow(optOut: OptOut): Row {
  return {
    id: optOut.id,
    owner_id: optOut.ownerId,
    contact_id: optOut.contactId,
    phone_e164: optOut.phoneE164,
    reason: optOut.reason,
    opted_out_at: optOut.optedOutAt,
    created_at: optOut.createdAt,
  };
}

function campaignRow(campaign: Campaign): Row {
  return {
    id: campaign.id,
    owner_id: campaign.ownerId,
    name: campaign.name,
    video_filename: campaign.videoFilename,
    video_note: campaign.videoNote,
    status: campaign.status,
    created_at: campaign.createdAt,
    updated_at: campaign.updatedAt,
    paused_at: campaign.pausedAt,
    stopped_at: campaign.stoppedAt,
    cancelled_at: campaign.cancelledAt,
    completed_at: campaign.completedAt,
  };
}

function recipientRow(recipient: CampaignRecipient): Row {
  return {
    id: recipient.id,
    owner_id: recipient.ownerId,
    campaign_id: recipient.campaignId,
    contact_id: recipient.contactId,
    position: recipient.position,
    status: recipient.status,
    chat_opened_at: recipient.chatOpenedAt,
    manually_confirmed_at: recipient.manuallyConfirmedAt,
    replied_at: recipient.repliedAt,
    failed_at: recipient.failedAt,
    failure_note: recipient.failureNote,
    skipped_at: recipient.skippedAt,
    skip_reason: recipient.skipReason,
    opted_out_at: recipient.optedOutAt,
    created_at: recipient.createdAt,
    updated_at: recipient.updatedAt,
  };
}

function logRow(entry: ActivityLog): Row {
  return {
    id: entry.id,
    owner_id: entry.ownerId,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    metadata: entry.metadata,
    created_at: entry.createdAt,
  };
}

async function upsert(supabase: SupabaseClient, table: string, row: Row, onConflict?: string) {
  const query = supabase.from(table).upsert(row, onConflict ? { onConflict } : undefined);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

async function remove(supabase: SupabaseClient, table: string, column: string, id: string) {
  const { error } = await supabase.from(table).delete().eq(column, id);
  if (error) throw new Error(error.message);
}

function changed(before: Row | undefined, after: Row): boolean {
  return !before || JSON.stringify(before) !== JSON.stringify(after);
}

async function upsertChanged(
  supabase: SupabaseClient,
  table: string,
  before: Row[],
  after: Row[],
  key: (row: Row) => string,
  onConflict?: string,
) {
  const beforeMap = new Map(before.map((row) => [key(row), row]));
  for (const row of after) {
    if (changed(beforeMap.get(key(row)), row)) await upsert(supabase, table, row, onConflict);
  }
}

async function deleteMissing(
  supabase: SupabaseClient,
  table: string,
  before: Row[],
  after: Row[],
  key: (row: Row) => string,
  keyColumn: string,
) {
  const afterKeys = new Set(after.map(key));
  for (const row of before) {
    if (!afterKeys.has(key(row))) await remove(supabase, table, keyColumn, key(row));
  }
}

export async function persistSupabaseDatabase(before: Database, after: Database): Promise<void> {
  const supabase = await client();
  const id = (row: Row) => text(row.id);
  const profilesBefore = before.profiles.map(profileRow);
  const profilesAfter = after.profiles.map(profileRow);
  const groupsBefore = before.groups.map(groupRow);
  const groupsAfter = after.groups.map(groupRow);
  const contactsBefore = before.contacts.map(contactRow);
  const contactsAfter = after.contacts.map(contactRow);
  const campaignsBefore = before.campaigns.map(campaignRow);
  const campaignsAfter = after.campaigns.map(campaignRow);
  const consentsBefore = before.consents.map(consentRow);
  const consentsAfter = after.consents.map(consentRow);
  const optOutsBefore = before.optOuts.map(optOutRow);
  const optOutsAfter = after.optOuts.map(optOutRow);
  const recipientsBefore = before.recipients.map(recipientRow);
  const recipientsAfter = after.recipients.map(recipientRow);

  await upsertChanged(supabase, "profiles", profilesBefore, profilesAfter, id);
  await upsertChanged(supabase, "contact_groups", groupsBefore, groupsAfter, id);
  await upsertChanged(supabase, "contacts", contactsBefore, contactsAfter, id);
  await upsertChanged(supabase, "campaigns", campaignsBefore, campaignsAfter, id);

  await deleteMissing(supabase, "campaign_recipients", recipientsBefore, recipientsAfter, id, "id");
  await deleteMissing(supabase, "consent_records", consentsBefore, consentsAfter, id, "id");
  const memberKey = (row: Row) => `${text(row.group_id)}:${text(row.contact_id)}`;
  const membersBefore = before.members.map(memberRow);
  const membersAfter = after.members.map(memberRow);
  const afterMemberKeys = new Set(membersAfter.map(memberKey));
  for (const row of membersBefore) {
    if (!afterMemberKeys.has(memberKey(row))) {
      const { error } = await supabase
        .from("contact_group_members")
        .delete()
        .eq("group_id", row.group_id)
        .eq("contact_id", row.contact_id);
      if (error) throw new Error(error.message);
    }
  }

  await deleteMissing(supabase, "contacts", contactsBefore, contactsAfter, id, "id");
  await deleteMissing(supabase, "contact_groups", groupsBefore, groupsAfter, id, "id");
  await deleteMissing(supabase, "campaigns", campaignsBefore, campaignsAfter, id, "id");

  const beforeMemberMap = new Map(membersBefore.map((row) => [memberKey(row), row]));
  for (const row of membersAfter) {
    if (changed(beforeMemberMap.get(memberKey(row)), row)) {
      await upsert(supabase, "contact_group_members", row, "group_id,contact_id");
    }
  }
  await upsertChanged(supabase, "consent_records", consentsBefore, consentsAfter, id);
  await upsertChanged(supabase, "opt_outs", optOutsBefore, optOutsAfter, id);
  await upsertChanged(supabase, "campaign_recipients", recipientsBefore, recipientsAfter, id);

  const knownLogs = new Set(before.logs.map((entry) => entry.id));
  for (const entry of after.logs) {
    if (!knownLogs.has(entry.id)) await upsert(supabase, "activity_logs", logRow(entry));
  }
}

export function emptyOwnerDatabase(): Database {
  return emptyDatabase();
}
