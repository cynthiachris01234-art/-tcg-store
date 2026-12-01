import {
  BUSINESS_NAME,
  DEFAULT_BUSINESS_WHATSAPP,
  DEFAULT_COUNTRY_CODE,
} from "@/lib/constants";
import { parseConsentDate } from "@/lib/dates";
import { eligibilityFor } from "@/lib/eligibility";
import { classifyRows, type MappedRow } from "@/lib/import-rows";
import { normalizePhone } from "@/lib/phone";
import {
  campaignFormSchema,
  contactFormSchema,
  firstZodError,
  groupFormSchema,
  settingsFormSchema,
  type CampaignFormValues,
  type ContactFormValues,
  type GroupFormValues,
  type SettingsFormValues,
} from "@/lib/schemas";
import { transitionCampaign, transitionRecipient } from "@/lib/transitions";
import type {
  ActivityLog,
  Campaign,
  CampaignRecipient,
  ClassifiedRow,
  ConsentRecord,
  Contact,
  ContactGroup,
  Database,
  GroupMember,
  OptOut,
  Profile,
} from "@/lib/types";

export type EngineResult<T> =
  | { ok: true; db: Database; data: T }
  | { ok: false; db: Database; error: string };

export function emptyDatabase(): Database {
  return {
    profiles: [],
    contacts: [],
    groups: [],
    members: [],
    consents: [],
    optOuts: [],
    campaigns: [],
    recipients: [],
    logs: [],
  };
}

export function createId(): string {
  return crypto.randomUUID();
}

function fail<T>(db: Database, error: string): EngineResult<T> {
  return { ok: false, db, error };
}

function profileOf(db: Database, ownerId: string): Profile | undefined {
  return db.profiles.find((profile) => profile.id === ownerId);
}

export function ensureProfile(db: Database, ownerId: string, now: string): Database {
  if (profileOf(db, ownerId)) return db;
  const profile: Profile = {
    id: ownerId,
    businessName: BUSINESS_NAME,
    defaultCountryCode: DEFAULT_COUNTRY_CODE,
    businessWhatsapp: DEFAULT_BUSINESS_WHATSAPP,
    displayName: "Admin",
    createdAt: now,
    updatedAt: now,
  };
  return { ...db, profiles: [...db.profiles, profile] };
}

function callingCode(db: Database, ownerId: string): string {
  return profileOf(db, ownerId)?.defaultCountryCode || DEFAULT_COUNTRY_CODE;
}

function appendLog(
  db: Database,
  ownerId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown>,
  now: string,
): Database {
  const entry: ActivityLog = {
    id: createId(),
    ownerId,
    action,
    entityType,
    entityId,
    metadata,
    createdAt: now,
  };
  return { ...db, logs: [...db.logs, entry] };
}

function consentPair(source: string, date: string, now: Date): { ok: true; iso?: string } | { ok: false; error: string } {
  const hasSource = source.trim().length > 0;
  const hasDate = date.trim().length > 0;
  if (!hasSource && !hasDate) return { ok: true };
  if (hasSource !== hasDate) {
    return { ok: false, error: "Consent needs both a source and a date, or leave both empty." };
  }
  const parsed = parseConsentDate(date, now);
  if (!parsed.ok) return parsed;
  return { ok: true, iso: parsed.iso };
}

function optedOutPhone(db: Database, ownerId: string, phone: string, contactId?: string): boolean {
  return db.optOuts.some(
    (optOut) =>
      optOut.ownerId === ownerId &&
      (optOut.phoneE164 === phone || (contactId != null && optOut.contactId === contactId)),
  );
}

function refreshContact(db: Database, ownerId: string, contactId: string, now: string): Database {
  const contact = db.contacts.find((item) => item.id === contactId && item.ownerId === ownerId);
  if (!contact) return db;
  const next = eligibilityFor(contact, db.consents, db.optOuts);
  if (next.status === contact.status) return db;
  return {
    ...db,
    contacts: db.contacts.map((item) =>
      item.id === contactId ? { ...item, status: next.status, updatedAt: now } : item,
    ),
  };
}

function replaceCampaign(db: Database, campaign: Campaign): Database {
  return { ...db, campaigns: db.campaigns.map((item) => (item.id === campaign.id ? campaign : item)) };
}

function replaceRecipient(db: Database, recipient: CampaignRecipient): Database {
  return {
    ...db,
    recipients: db.recipients.map((item) => (item.id === recipient.id ? recipient : item)),
  };
}

function maybeComplete(db: Database, ownerId: string, campaignId: string, now: string): Database {
  const campaign = db.campaigns.find((item) => item.id === campaignId && item.ownerId === ownerId);
  if (!campaign || campaign.status !== "active") return db;
  const open = db.recipients.some(
    (recipient) =>
      recipient.campaignId === campaignId &&
      (recipient.status === "pending" || recipient.status === "chat_opened"),
  );
  if (open) return db;
  const completed: Campaign = { ...campaign, status: "completed", completedAt: now, updatedAt: now };
  return appendLog(
    replaceCampaign(db, completed),
    ownerId,
    "campaign_completed",
    "campaign",
    campaignId,
    { deliveryVerified: false },
    now,
  );
}

export function createContact(
  db: Database,
  ownerId: string,
  input: ContactFormValues,
  now: string,
): EngineResult<Contact> {
  const parsed = contactFormSchema.safeParse(input);
  if (!parsed.success) return fail(db, firstZodError(parsed.error));
  const phone = normalizePhone(parsed.data.phone, callingCode(db, ownerId));
  if (!phone.ok) return fail(db, phone.error);
  if (db.contacts.some((contact) => contact.ownerId === ownerId && contact.phoneE164 === phone.e164)) {
    return fail(db, "That number is already in your contacts.");
  }
  const consent = consentPair(parsed.data.consentSource, parsed.data.consentDate, new Date(now));
  if (!consent.ok) return fail(db, consent.error);

  const contact: Contact = {
    id: createId(),
    ownerId,
    fullName: parsed.data.fullName,
    phoneE164: phone.e164,
    notes: parsed.data.notes,
    status: "ineligible",
    createdAt: now,
    updatedAt: now,
  };
  let next: Database = { ...db, contacts: [...db.contacts, contact] };
  if (consent.iso) {
    const record: ConsentRecord = {
      id: createId(),
      ownerId,
      contactId: contact.id,
      source: parsed.data.consentSource.trim(),
      consentedAt: consent.iso,
      notes: "",
      createdAt: now,
    };
    next = { ...next, consents: [...next.consents, record] };
  }
  if (optedOutPhone(next, ownerId, contact.phoneE164)) {
    const optOut = next.optOuts.find((item) => item.ownerId === ownerId && item.phoneE164 === contact.phoneE164);
    if (optOut && !optOut.contactId) {
      next = {
        ...next,
        optOuts: next.optOuts.map((item) => (item.id === optOut.id ? { ...item, contactId: contact.id } : item)),
      };
    }
  }
  next = refreshContact(next, ownerId, contact.id, now);
  const saved = next.contacts.find((item) => item.id === contact.id)!;
  next = appendLog(next, ownerId, "contact_created", "contact", contact.id, { eligible: saved.status === "eligible" }, now);
  return { ok: true, db: next, data: saved };
}

export function updateContact(
  db: Database,
  ownerId: string,
  contactId: string,
  input: ContactFormValues,
  now: string,
): EngineResult<Contact> {
  const existing = db.contacts.find((contact) => contact.id === contactId && contact.ownerId === ownerId);
  if (!existing) return fail(db, "Contact not found.");
  const parsed = contactFormSchema.safeParse(input);
  if (!parsed.success) return fail(db, firstZodError(parsed.error));
  const phone = normalizePhone(parsed.data.phone, callingCode(db, ownerId));
  if (!phone.ok) return fail(db, phone.error);
  if (
    db.contacts.some(
      (contact) => contact.ownerId === ownerId && contact.phoneE164 === phone.e164 && contact.id !== contactId,
    )
  ) {
    return fail(db, "That number is already in your contacts.");
  }
  const consent = consentPair(parsed.data.consentSource, parsed.data.consentDate, new Date(now));
  if (!consent.ok) return fail(db, consent.error);

  let next: Database = {
    ...db,
    contacts: db.contacts.map((contact) =>
      contact.id === contactId
        ? {
            ...contact,
            fullName: parsed.data.fullName,
            phoneE164: phone.e164,
            notes: parsed.data.notes,
            updatedAt: now,
          }
        : contact,
    ),
  };
  if (consent.iso) {
    const record: ConsentRecord = {
      id: createId(),
      ownerId,
      contactId,
      source: parsed.data.consentSource.trim(),
      consentedAt: consent.iso,
      notes: "",
      createdAt: now,
    };
    next = { ...next, consents: [...next.consents, record] };
  }
  next = refreshContact(next, ownerId, contactId, now);
  const saved = next.contacts.find((contact) => contact.id === contactId)!;
  next = appendLog(next, ownerId, "contact_updated", "contact", contactId, { status: saved.status }, now);
  return { ok: true, db: next, data: saved };
}

export function deleteContact(db: Database, ownerId: string, contactId: string, now: string): EngineResult<{ id: string }> {
  const existing = db.contacts.find((contact) => contact.id === contactId && contact.ownerId === ownerId);
  if (!existing) return fail(db, "Contact not found.");
  const blocked = db.recipients.some((recipient) => recipient.contactId === contactId && recipient.ownerId === ownerId);
  if (blocked) {
    return fail(db, "This person is on a campaign. Opt them out instead of deleting the history.");
  }
  const next = appendLog(
    {
      ...db,
      contacts: db.contacts.filter((contact) => contact.id !== contactId),
      consents: db.consents.filter((consent) => consent.contactId !== contactId),
      members: db.members.filter((member) => member.contactId !== contactId),
    },
    ownerId,
    "contact_deleted",
    "contact",
    contactId,
    {},
    now,
  );
  return { ok: true, db: next, data: { id: contactId } };
}

export function optOutContact(
  db: Database,
  ownerId: string,
  contactId: string,
  reason: string,
  now: string,
): EngineResult<OptOut> {
  const contact = db.contacts.find((item) => item.id === contactId && item.ownerId === ownerId);
  if (!contact) return fail(db, "Contact not found.");
  const trimmed = reason.trim().slice(0, 500);
  let next = db;
  let optOut = next.optOuts.find((item) => item.ownerId === ownerId && item.phoneE164 === contact.phoneE164);
  if (!optOut) {
    optOut = {
      id: createId(),
      ownerId,
      contactId,
      phoneE164: contact.phoneE164,
      reason: trimmed,
      optedOutAt: now,
      createdAt: now,
    };
    next = { ...next, optOuts: [...next.optOuts, optOut] };
  } else if (!optOut.contactId || (trimmed && optOut.reason !== trimmed)) {
    optOut = { ...optOut, contactId, reason: trimmed || optOut.reason };
    next = { ...next, optOuts: next.optOuts.map((item) => (item.id === optOut!.id ? optOut! : item)) };
  }

  next = refreshContact(next, ownerId, contactId, now);
  const affected = new Set<string>();
  next = {
    ...next,
    recipients: next.recipients.map((recipient) => {
      if (recipient.ownerId !== ownerId || recipient.contactId !== contactId) return recipient;
      if (recipient.status !== "pending" && recipient.status !== "chat_opened" && recipient.status !== "skipped") {
        return recipient;
      }
      const moved = transitionRecipient(recipient.status, { type: "opt_out" }, "active");
      if (!moved.ok) return recipient;
      affected.add(recipient.campaignId);
      return { ...recipient, status: moved.status, optedOutAt: now, updatedAt: now };
    }),
  };
  for (const campaignId of affected) {
    next = maybeComplete(next, ownerId, campaignId, now);
  }
  next = appendLog(next, ownerId, "opt_out_recorded", "contact", contactId, { phone: contact.phoneE164 }, now);
  return { ok: true, db: next, data: next.optOuts.find((item) => item.id === optOut!.id)! };
}

export function createGroup(
  db: Database,
  ownerId: string,
  input: GroupFormValues,
  now: string,
): EngineResult<ContactGroup> {
  const parsed = groupFormSchema.safeParse(input);
  if (!parsed.success) return fail(db, firstZodError(parsed.error));
  const name = parsed.data.name;
  if (db.groups.some((group) => group.ownerId === ownerId && group.name.toLowerCase() === name.toLowerCase())) {
    return fail(db, "You already have a group with that name.");
  }
  const group: ContactGroup = {
    id: createId(),
    ownerId,
    name,
    description: parsed.data.description,
    createdAt: now,
  };
  const next = appendLog({ ...db, groups: [...db.groups, group] }, ownerId, "group_created", "group", group.id, {}, now);
  return { ok: true, db: next, data: group };
}

export function deleteGroup(db: Database, ownerId: string, groupId: string, now: string): EngineResult<{ id: string }> {
  const group = db.groups.find((item) => item.id === groupId && item.ownerId === ownerId);
  if (!group) return fail(db, "Group not found.");
  const next = appendLog(
    {
      ...db,
      groups: db.groups.filter((item) => item.id !== groupId),
      members: db.members.filter((member) => member.groupId !== groupId),
    },
    ownerId,
    "group_deleted",
    "group",
    groupId,
    {},
    now,
  );
  return { ok: true, db: next, data: { id: groupId } };
}

export function setGroupMembers(
  db: Database,
  ownerId: string,
  groupId: string,
  contactIds: string[],
  now: string,
): EngineResult<{ count: number }> {
  const group = db.groups.find((item) => item.id === groupId && item.ownerId === ownerId);
  if (!group) return fail(db, "Group not found.");
  const unique = [...new Set(contactIds)];
  for (const contactId of unique) {
    const contact = db.contacts.find((item) => item.id === contactId && item.ownerId === ownerId);
    if (!contact) return fail(db, "One of those contacts is not in your workspace.");
  }
  const kept = db.members.filter((member) => member.groupId !== groupId);
  const members: GroupMember[] = unique.map((contactId) => {
    const previous = db.members.find((member) => member.groupId === groupId && member.contactId === contactId);
    return previous ?? { groupId, contactId, ownerId, createdAt: now };
  });
  const next = appendLog(
    { ...db, members: [...kept, ...members] },
    ownerId,
    "group_members_updated",
    "group",
    groupId,
    { count: members.length },
    now,
  );
  return { ok: true, db: next, data: { count: members.length } };
}

export function planImport(db: Database, ownerId: string, rows: MappedRow[], now: string): ClassifiedRow[] {
  return classifyRows(rows, {
    defaultCallingCode: callingCode(db, ownerId),
    existingPhones: new Set(db.contacts.filter((contact) => contact.ownerId === ownerId).map((contact) => contact.phoneE164)),
    optedOutPhones: new Set(db.optOuts.filter((optOut) => optOut.ownerId === ownerId).map((optOut) => optOut.phoneE164)),
    now: new Date(now),
  });
}

export function applyImport(
  db: Database,
  ownerId: string,
  rows: MappedRow[],
  now: string,
): EngineResult<{ rows: ClassifiedRow[]; imported: number }> {
  const plan = planImport(db, ownerId, rows, now);
  let next = db;
  const groupsByName = new Map(
    next.groups.filter((group) => group.ownerId === ownerId).map((group) => [group.name.toLowerCase(), group]),
  );

  for (const row of plan) {
    if (row.outcome !== "eligible" && row.outcome !== "ineligible" && row.outcome !== "opted_out") continue;
    if (!row.phoneE164) continue;
    const contact: Contact = {
      id: createId(),
      ownerId,
      fullName: row.fullName,
      phoneE164: row.phoneE164,
      notes: row.notes,
      status: row.outcome === "opted_out" ? "opted_out" : row.outcome === "eligible" ? "eligible" : "ineligible",
      createdAt: now,
      updatedAt: now,
    };
    next = { ...next, contacts: [...next.contacts, contact] };
    if (row.outcome === "eligible") {
      const consentDate = parseConsentDate(row.consentDate, new Date(now));
      if (consentDate.ok) {
        const record: ConsentRecord = {
          id: createId(),
          ownerId,
          contactId: contact.id,
          source: row.consentSource.trim(),
          consentedAt: consentDate.iso,
          notes: "",
          createdAt: now,
        };
        next = { ...next, consents: [...next.consents, record] };
      }
    }
    if (row.outcome === "opted_out") {
      const existing = next.optOuts.find((item) => item.ownerId === ownerId && item.phoneE164 === contact.phoneE164);
      if (existing && !existing.contactId) {
        next = {
          ...next,
          optOuts: next.optOuts.map((item) => (item.id === existing.id ? { ...item, contactId: contact.id } : item)),
        };
      }
    }
    if (row.groupName.trim()) {
      let group = groupsByName.get(row.groupName.trim().toLowerCase());
      if (!group) {
        group = {
          id: createId(),
          ownerId,
          name: row.groupName.trim(),
          description: "Created from import",
          createdAt: now,
        };
        groupsByName.set(group.name.toLowerCase(), group);
        next = { ...next, groups: [...next.groups, group] };
      }
      next = {
        ...next,
        members: [...next.members, { groupId: group.id, contactId: contact.id, ownerId, createdAt: now }],
      };
    }
  }

  const imported = plan.filter((row) => row.outcome === "eligible" || row.outcome === "ineligible" || row.outcome === "opted_out").length;
  next = appendLog(
    next,
    ownerId,
    "contacts_imported",
    "import",
    null,
    {
      imported,
      eligible: plan.filter((row) => row.outcome === "eligible").length,
      ineligible: plan.filter((row) => row.outcome === "ineligible").length,
      duplicates: plan.filter((row) => row.outcome === "duplicate").length,
      rejected: plan.filter((row) => row.outcome === "rejected").length,
    },
    now,
  );
  return { ok: true, db: next, data: { rows: plan, imported } };
}

export interface AudiencePerson {
  contactId: string;
  fullName: string;
  phoneE164: string;
  reason: string;
}

export interface AudiencePlan {
  included: AudiencePerson[];
  excluded: AudiencePerson[];
}

export function buildAudience(db: Database, ownerId: string, groupIds: string[], contactIds: string[]): AudiencePlan {
  const ordered: Contact[] = [];
  const seen = new Set<string>();
  const push = (contact: Contact | undefined) => {
    if (!contact || contact.ownerId !== ownerId || seen.has(contact.id)) return;
    seen.add(contact.id);
    ordered.push(contact);
  };

  for (const groupId of groupIds) {
    const group = db.groups.find((item) => item.id === groupId && item.ownerId === ownerId);
    if (!group) continue;
    const members = db.members
      .filter((member) => member.groupId === group.id)
      .map((member) => db.contacts.find((contact) => contact.id === member.contactId))
      .filter((contact): contact is Contact => Boolean(contact))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    members.forEach(push);
  }
  [...contactIds]
    .map((id) => db.contacts.find((contact) => contact.id === id && contact.ownerId === ownerId))
    .filter((contact): contact is Contact => Boolean(contact))
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
    .forEach(push);

  const included: AudiencePerson[] = [];
  const excluded: AudiencePerson[] = [];
  for (const contact of ordered) {
    const result = eligibilityFor(contact, db.consents, db.optOuts);
    const person = { contactId: contact.id, fullName: contact.fullName, phoneE164: contact.phoneE164, reason: result.reason };
    if (result.eligible) included.push(person);
    else excluded.push(person);
  }
  return { included, excluded };
}

export function createCampaign(
  db: Database,
  ownerId: string,
  input: CampaignFormValues,
  now: string,
): EngineResult<Campaign> {
  const parsed = campaignFormSchema.safeParse(input);
  if (!parsed.success) return fail(db, firstZodError(parsed.error));
  if (!parsed.data.acknowledged) {
    return fail(
      db,
      "Confirm that you will send each view-once video yourself in the WhatsApp Business app.",
    );
  }
  for (const groupId of parsed.data.groupIds) {
    if (!db.groups.some((group) => group.id === groupId && group.ownerId === ownerId)) {
      return fail(db, "One of the selected groups is not in your workspace.");
    }
  }
  const audience = buildAudience(db, ownerId, parsed.data.groupIds, parsed.data.contactIds);
  if (audience.included.length === 0) {
    return fail(db, "No eligible contacts. Consent source and date are required, and opted-out people stay out.");
  }

  const campaign: Campaign = {
    id: createId(),
    ownerId,
    name: parsed.data.name,
    videoFilename: parsed.data.videoFilename,
    videoNote: parsed.data.videoNote,
    status: "active",
    createdAt: now,
    updatedAt: now,
    pausedAt: null,
    stoppedAt: null,
    cancelledAt: null,
    completedAt: null,
  };
  const recipients: CampaignRecipient[] = audience.included.map((person, index) => ({
    id: createId(),
    ownerId,
    campaignId: campaign.id,
    contactId: person.contactId,
    position: index + 1,
    status: "pending",
    chatOpenedAt: null,
    manuallyConfirmedAt: null,
    repliedAt: null,
    failedAt: null,
    failureNote: "",
    skippedAt: null,
    skipReason: "",
    optedOutAt: null,
    createdAt: now,
    updatedAt: now,
  }));
  let next: Database = {
    ...db,
    campaigns: [...db.campaigns, campaign],
    recipients: [...db.recipients, ...recipients],
  };
  next = appendLog(
    next,
    ownerId,
    "campaign_created",
    "campaign",
    campaign.id,
    {
      recipients: recipients.length,
      excluded: audience.excluded.length,
      videoUploaded: false,
      automatedSend: false,
    },
    now,
  );
  return { ok: true, db: next, data: campaign };
}

export function setCampaignStatus(
  db: Database,
  ownerId: string,
  campaignId: string,
  nextStatus: "paused" | "active" | "cancelled" | "stopped",
  now: string,
): EngineResult<Campaign> {
  const campaign = db.campaigns.find((item) => item.id === campaignId && item.ownerId === ownerId);
  if (!campaign) return fail(db, "Campaign not found.");
  const moved = transitionCampaign(campaign.status, nextStatus);
  if (!moved.ok) return fail(db, moved.error);
  const updated: Campaign = {
    ...campaign,
    status: nextStatus,
    updatedAt: now,
    pausedAt: nextStatus === "paused" ? now : campaign.pausedAt,
    stoppedAt: nextStatus === "stopped" ? now : campaign.stoppedAt,
    cancelledAt: nextStatus === "cancelled" ? now : campaign.cancelledAt,
  };
  const action =
    nextStatus === "paused"
      ? "campaign_paused"
      : nextStatus === "active"
        ? "campaign_resumed"
        : nextStatus === "cancelled"
          ? "campaign_cancelled"
          : "campaign_emergency_stop";
  const remaining = db.recipients.filter(
    (recipient) =>
      recipient.campaignId === campaignId &&
      (recipient.status === "pending" || recipient.status === "chat_opened"),
  ).length;
  const next = appendLog(replaceCampaign(db, updated), ownerId, action, "campaign", campaignId, { remaining, automated: false }, now);
  return { ok: true, db: next, data: updated };
}

function requireRecipient(db: Database, ownerId: string, recipientId: string): { recipient: CampaignRecipient; campaign: Campaign } | { error: string } {
  const recipient = db.recipients.find((item) => item.id === recipientId && item.ownerId === ownerId);
  if (!recipient) return { error: "Recipient not found." };
  const campaign = db.campaigns.find((item) => item.id === recipient.campaignId && item.ownerId === ownerId);
  if (!campaign) return { error: "Campaign not found." };
  return { recipient, campaign };
}

export function openChat(
  db: Database,
  ownerId: string,
  recipientId: string,
  now: string,
): EngineResult<{ urlPhone: string; status: CampaignRecipient["status"]; alreadyOpen: boolean }> {
  const found = requireRecipient(db, ownerId, recipientId);
  if ("error" in found) return fail(db, found.error);
  const contact = db.contacts.find((item) => item.id === found.recipient.contactId && item.ownerId === ownerId);
  if (!contact) return fail(db, "Contact not found.");
  const gate = eligibilityFor(contact, db.consents, db.optOuts);
  if (!gate.eligible) return fail(db, gate.reason);

  const moved = transitionRecipient(found.recipient.status, { type: "open_chat" }, found.campaign.status);
  if (!moved.ok) return fail(db, moved.error);

  const alreadyOpen = found.recipient.status === "chat_opened";
  const recipient: CampaignRecipient = {
    ...found.recipient,
    status: "chat_opened",
    chatOpenedAt: found.recipient.chatOpenedAt ?? now,
    updatedAt: now,
  };
  let next = replaceRecipient(db, recipient);
  next = appendLog(
    next,
    ownerId,
    alreadyOpen ? "chat_link_opened_again" : "chat_opened",
    "campaign_recipient",
    recipient.id,
    { sent: false, deliveryVerified: false },
    now,
  );
  return { ok: true, db: next, data: { urlPhone: contact.phoneE164, status: recipient.status, alreadyOpen } };
}

export function confirmSent(
  db: Database,
  ownerId: string,
  recipientId: string,
  attestation: boolean,
  now: string,
): EngineResult<CampaignRecipient> {
  const found = requireRecipient(db, ownerId, recipientId);
  if ("error" in found) return fail(db, found.error);
  const moved = transitionRecipient(
    found.recipient.status,
    { type: "confirm_sent", attestation },
    found.campaign.status,
  );
  if (!moved.ok) return fail(db, moved.error);
  const recipient: CampaignRecipient = {
    ...found.recipient,
    status: "manually_confirmed_sent",
    manuallyConfirmedAt: now,
    updatedAt: now,
  };
  let next = replaceRecipient(db, recipient);
  next = appendLog(
    next,
    ownerId,
    "manual_confirm_sent",
    "campaign_recipient",
    recipient.id,
    { deliveryVerified: false, autoMarkedFromChatOpen: false, retry: false },
    now,
  );
  next = maybeComplete(next, ownerId, found.campaign.id, now);
  return { ok: true, db: next, data: recipient };
}

export function markReplied(
  db: Database,
  ownerId: string,
  recipientId: string,
  now: string,
): EngineResult<CampaignRecipient> {
  const found = requireRecipient(db, ownerId, recipientId);
  if ("error" in found) return fail(db, found.error);
  const moved = transitionRecipient(found.recipient.status, { type: "mark_replied" }, found.campaign.status);
  if (!moved.ok) return fail(db, moved.error);
  const recipient: CampaignRecipient = {
    ...found.recipient,
    status: "replied",
    repliedAt: now,
    updatedAt: now,
  };
  let next = replaceRecipient(db, recipient);
  next = appendLog(
    next,
    ownerId,
    "reply_recorded",
    "campaign_recipient",
    recipient.id,
    { operatorReported: true, deliveryVerified: false },
    now,
  );
  next = maybeComplete(next, ownerId, found.campaign.id, now);
  return { ok: true, db: next, data: recipient };
}

export function markFailed(
  db: Database,
  ownerId: string,
  recipientId: string,
  note: string,
  now: string,
): EngineResult<CampaignRecipient> {
  const found = requireRecipient(db, ownerId, recipientId);
  if ("error" in found) return fail(db, found.error);
  const moved = transitionRecipient(found.recipient.status, { type: "mark_failed", note }, found.campaign.status);
  if (!moved.ok) return fail(db, moved.error);
  const recipient: CampaignRecipient = {
    ...found.recipient,
    status: "failed",
    failedAt: now,
    failureNote: note.trim(),
    updatedAt: now,
  };
  let next = replaceRecipient(db, recipient);
  next = appendLog(
    next,
    ownerId,
    "recipient_failed",
    "campaign_recipient",
    recipient.id,
    { retry: false, note: note.trim() },
    now,
  );
  next = maybeComplete(next, ownerId, found.campaign.id, now);
  return { ok: true, db: next, data: recipient };
}

export function skipRecipient(
  db: Database,
  ownerId: string,
  recipientId: string,
  reason: string,
  now: string,
): EngineResult<CampaignRecipient> {
  const found = requireRecipient(db, ownerId, recipientId);
  if ("error" in found) return fail(db, found.error);
  const moved = transitionRecipient(found.recipient.status, { type: "skip", reason }, found.campaign.status);
  if (!moved.ok) return fail(db, moved.error);
  const recipient: CampaignRecipient = {
    ...found.recipient,
    status: "skipped",
    skippedAt: now,
    skipReason: reason.trim(),
    updatedAt: now,
  };
  let next = replaceRecipient(db, recipient);
  next = appendLog(next, ownerId, "recipient_skipped", "campaign_recipient", recipient.id, { reason: reason.trim() }, now);
  next = maybeComplete(next, ownerId, found.campaign.id, now);
  return { ok: true, db: next, data: recipient };
}

export function updateSettings(
  db: Database,
  ownerId: string,
  input: SettingsFormValues,
  now: string,
): EngineResult<Profile> {
  const parsed = settingsFormSchema.safeParse(input);
  if (!parsed.success) return fail(db, firstZodError(parsed.error));
  const phone = normalizePhone(parsed.data.businessWhatsapp, parsed.data.defaultCountryCode);
  if (!phone.ok) return fail(db, phone.error);
  const current = profileOf(ensureProfile(db, ownerId, now), ownerId)!;
  const profile: Profile = {
    ...current,
    businessName: parsed.data.businessName,
    displayName: parsed.data.displayName,
    defaultCountryCode: parsed.data.defaultCountryCode,
    businessWhatsapp: phone.e164,
    updatedAt: now,
  };
  const base = ensureProfile(db, ownerId, now);
  const next = appendLog(
    { ...base, profiles: base.profiles.map((item) => (item.id === ownerId ? profile : item)) },
    ownerId,
    "settings_updated",
    "profile",
    ownerId,
    { businessWhatsappIsCredential: false },
    now,
  );
  return { ok: true, db: next, data: profile };
}

export function loadSampleWorkspace(db: Database, ownerId: string, now: string): EngineResult<{ inserted: number }> {
  if (db.contacts.some((contact) => contact.ownerId === ownerId)) {
    return fail(db, "Sample contacts load only into an empty workspace.");
  }
  const samples: ContactFormValues[] = [
    {
      fullName: "Amina Ngo",
      phone: "677123456",
      notes: "Sample. Asked about new arrivals in the shop.",
      consentSource: "In-store signup",
      consentDate: "2026-11-01",
    },
    {
      fullName: "Jean-Paul Mbarga",
      phone: "690000001",
      notes: "Sample. Website form.",
      consentSource: "Website form",
      consentDate: "2026-11-15",
    },
    {
      fullName: "Sarah Fon",
      phone: "655123456",
      notes: "Sample. No consent yet, so she stays ineligible.",
      consentSource: "",
      consentDate: "",
    },
  ];
  let next = db;
  const ids: string[] = [];
  for (const sample of samples) {
    const created = createContact(next, ownerId, sample, now);
    if (!created.ok) return fail(db, created.error);
    next = created.db;
    ids.push(created.data.id);
  }
  const group = createGroup(next, ownerId, { name: "Douala sample", description: "Fictional local-preview contacts." }, now);
  if (!group.ok) return fail(db, group.error);
  next = group.db;
  const members = setGroupMembers(next, ownerId, group.data.id, [ids[0]!], now);
  if (!members.ok) return fail(db, members.error);
  next = appendLog(members.db, ownerId, "sample_loaded", "workspace", null, { fictional: true }, now);
  return { ok: true, db: next, data: { inserted: samples.length } };
}
