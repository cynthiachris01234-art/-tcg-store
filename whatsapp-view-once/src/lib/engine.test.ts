import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/analytics";
import { activitySnapshot } from "@/lib/activity";
import { CHAT_OPEN_WARNING_THRESHOLD } from "@/lib/constants";
import {
  applyImport,
  buildAudience,
  confirmSent,
  createCampaign,
  createContact,
  createGroup,
  emptyDatabase,
  ensureProfile,
  loadSampleWorkspace,
  markFailed,
  markReplied,
  openChat,
  optOutContact,
  setCampaignStatus,
  setGroupMembers,
} from "@/lib/engine";
import type { ActivityLog, Database } from "@/lib/types";
import { whatsAppChatLink } from "@/lib/wa";

const NOW = "2026-12-01T10:00:00.000Z";
const LATER = "2026-12-01T10:05:00.000Z";
const OWNER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

function workspace(): Database {
  return ensureProfile(emptyDatabase(), OWNER, NOW);
}

function must<T>(result: { ok: true; db: Database; data: T } | { ok: false; db: Database; error: string }) {
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe("contacts, consent, and opt-out", () => {
  it("keeps a contact ineligible until consent has a source and a date", () => {
    const created = must(createContact(workspace(), OWNER, {
      fullName: "Sarah Fon",
      phone: "655123456",
      notes: "",
      consentSource: "",
      consentDate: "",
    }, NOW));
    expect(created.data.status).toBe("ineligible");
    expect(created.data.phoneE164).toBe("+237655123456");
  });

  it("defaults Cameroon numbers and accepts international numbers", () => {
    const local = must(createContact(workspace(), OWNER, {
      fullName: "Amina Ngo",
      phone: "677 123 456",
      notes: "",
      consentSource: "In-store signup",
      consentDate: "2026-11-01",
    }, NOW));
    expect(local.data.phoneE164).toBe("+237677123456");
    expect(local.data.status).toBe("eligible");

    const foreign = must(createContact(local.db, OWNER, {
      fullName: "Claire Martin",
      phone: "+33612345678",
      notes: "",
      consentSource: "Website form",
      consentDate: "2026-11-02",
    }, NOW));
    expect(foreign.data.phoneE164).toBe("+33612345678");
  });

  it("rejects duplicates, half-filled consent, and invalid numbers", () => {
    const first = must(createContact(workspace(), OWNER, {
      fullName: "Amina Ngo",
      phone: "+237677123456",
      notes: "",
      consentSource: "Shop",
      consentDate: "2026-11-01",
    }, NOW));
    const duplicate = createContact(first.db, OWNER, {
      fullName: "Amina again",
      phone: "677123456",
      notes: "",
      consentSource: "Shop",
      consentDate: "2026-11-01",
    }, NOW);
    expect(duplicate.ok).toBe(false);

    const half = createContact(first.db, OWNER, {
      fullName: "Half",
      phone: "690000001",
      notes: "",
      consentSource: "Shop",
      consentDate: "",
    }, NOW);
    expect(half.ok).toBe(false);

    const bad = createContact(first.db, OWNER, {
      fullName: "Bad",
      phone: "123",
      notes: "",
      consentSource: "",
      consentDate: "",
    }, NOW);
    expect(bad.ok).toBe(false);
  });

  it("does not let one admin see or queue another admin's contacts", () => {
    let db = ensureProfile(ensureProfile(emptyDatabase(), OWNER, NOW), OTHER, NOW);
    db = must(createContact(db, OTHER, {
      fullName: "Private",
      phone: "680000001",
      notes: "",
      consentSource: "Form",
      consentDate: "2026-10-01",
    }, NOW)).db;
    const mine = summarize(db, OWNER);
    const theirs = summarize(db, OTHER);
    expect(mine.totalContacts).toBe(0);
    expect(theirs.eligible).toBe(1);
    const audience = buildAudience(db, OWNER, [], [db.contacts[0]!.id]);
    expect(audience.included).toHaveLength(0);
  });
});

describe("import", () => {
  it("removes duplicates and keeps rows without consent ineligible", () => {
    const result = must(applyImport(workspace(), OWNER, [
      { fullName: "Amina Ngo", phoneRaw: "677123456", consentSource: "Shop", consentDate: "2026-11-01", notes: "", groupName: "Douala" },
      { fullName: "Amina copy", phoneRaw: "+237677123456", consentSource: "Shop", consentDate: "2026-11-01", notes: "", groupName: "Douala" },
      { fullName: "Sarah Fon", phoneRaw: "655123456", consentSource: "", consentDate: "", notes: "", groupName: "" },
      { fullName: "", phoneRaw: "670000001", consentSource: "", consentDate: "", notes: "", groupName: "" },
    ], NOW));
    expect(result.data.imported).toBe(2);
    expect(result.db.contacts).toHaveLength(2);
    expect(result.db.groups).toHaveLength(1);
    expect(result.db.contacts.find((contact) => contact.fullName === "Sarah Fon")?.status).toBe("ineligible");
    const eligible = result.db.contacts.find((contact) => contact.fullName === "Amina Ngo");
    expect(eligible?.status).toBe("eligible");
  });
});

describe("campaign queue", () => {
  function queued() {
    let db = workspace();
    const amina = must(createContact(db, OWNER, {
      fullName: "Amina Ngo",
      phone: "677123456",
      notes: "",
      consentSource: "In-store signup",
      consentDate: "2026-11-01",
    }, NOW));
    db = amina.db;
    const sarah = must(createContact(db, OWNER, {
      fullName: "Sarah Fon",
      phone: "655123456",
      notes: "",
      consentSource: "",
      consentDate: "",
    }, NOW));
    db = sarah.db;
    const group = must(createGroup(db, OWNER, { name: "Douala", description: "" }, NOW));
    db = must(setGroupMembers(group.db, OWNER, group.data.id, [amina.data.id, sarah.data.id], NOW)).db;
    const campaign = must(createCampaign(db, OWNER, {
      name: "December drop",
      videoFilename: "drop.mp4",
      videoNote: "Use the short cut",
      groupIds: [group.data.id],
      contactIds: [],
      acknowledged: true,
    }, NOW));
    return { db: campaign.db, campaign: campaign.data, amina: amina.data.id };
  }

  it("queues only eligible people and refuses to create without the operator acknowledgement", () => {
    const ready = queued();
    expect(ready.db.recipients).toHaveLength(1);
    expect(ready.db.recipients[0]?.status).toBe("pending");
    expect(ready.db.recipients[0]?.manuallyConfirmedAt).toBeNull();
    const denied = createCampaign(ready.db, OWNER, {
      name: "Nope",
      videoFilename: "drop.mp4",
      videoNote: "",
      groupIds: [],
      contactIds: [ready.amina],
      acknowledged: false,
    }, NOW);
    expect(denied.ok).toBe(false);
  });

  it("does not mark a send when a chat is opened, and requires a later attestation", () => {
    const ready = queued();
    const recipient = ready.db.recipients[0]!;
    const opened = must(openChat(ready.db, OWNER, recipient.id, NOW));
    expect(opened.data.status).toBe("chat_opened");
    const stored = opened.db.recipients[0]!;
    expect(stored.manuallyConfirmedAt).toBeNull();
    expect(stored.chatOpenedAt).toBe(NOW);
    expect(summarize(opened.db, OWNER).manuallyCompletedSends).toBe(0);
    expect(whatsAppChatLink(opened.data.urlPhone)).toBe("https://wa.me/237677123456");
    expect(whatsAppChatLink(opened.data.urlPhone)).not.toContain("text=");

    const again = must(openChat(opened.db, OWNER, recipient.id, LATER));
    expect(again.db.recipients[0]?.chatOpenedAt).toBe(NOW);
    expect(again.db.recipients[0]?.manuallyConfirmedAt).toBeNull();

    const unattested = confirmSent(opened.db, OWNER, recipient.id, false, LATER);
    expect(unattested.ok).toBe(false);
    expect(unattested.db.recipients[0]?.status).toBe("chat_opened");

    const confirmed = must(confirmSent(opened.db, OWNER, recipient.id, true, LATER));
    expect(confirmed.data.status).toBe("manually_confirmed_sent");
    expect(confirmed.data.manuallyConfirmedAt).toBe(LATER);
    expect(summarize(confirmed.db, OWNER).manuallyCompletedSends).toBe(1);
    expect(confirmed.db.campaigns[0]?.status).toBe("completed");
  });

  it("does not count a reply as a completed send unless the operator confirmed", () => {
    const ready = queued();
    const recipient = ready.db.recipients[0]!;
    const opened = must(openChat(ready.db, OWNER, recipient.id, NOW));
    const replied = must(markReplied(opened.db, OWNER, recipient.id, LATER));
    expect(replied.data.manuallyConfirmedAt).toBeNull();
    expect(summarize(replied.db, OWNER).replies).toBe(1);
    expect(summarize(replied.db, OWNER).manuallyCompletedSends).toBe(0);
  });

  it("does not retry a failed recipient", () => {
    const ready = queued();
    const recipient = ready.db.recipients[0]!;
    const failed = must(markFailed(ready.db, OWNER, recipient.id, "Phone was off", NOW));
    expect(failed.data.status).toBe("failed");
    expect(openChat(failed.db, OWNER, recipient.id, LATER).ok).toBe(false);
    expect(confirmSent(failed.db, OWNER, recipient.id, true, LATER).ok).toBe(false);
    expect(failed.db.logs.some((log) => log.action === "recipient_failed" && log.metadata.retry === false)).toBe(true);
  });

  it("locks the queue on pause and emergency stop, while still recording an opt-out", () => {
    let db = workspace();
    const first = must(createContact(db, OWNER, {
      fullName: "Amina Ngo",
      phone: "677123456",
      notes: "",
      consentSource: "Shop",
      consentDate: "2026-11-01",
    }, NOW));
    db = first.db;
    const second = must(createContact(db, OWNER, {
      fullName: "Jean-Paul Mbarga",
      phone: "690000001",
      notes: "",
      consentSource: "Form",
      consentDate: "2026-11-02",
    }, NOW));
    db = second.db;
    const campaign = must(createCampaign(db, OWNER, {
      name: "Two",
      videoFilename: "a.mp4",
      videoNote: "",
      groupIds: [],
      contactIds: [first.data.id, second.data.id],
      acknowledged: true,
    }, NOW));
    db = campaign.db;
    const paused = must(setCampaignStatus(db, OWNER, campaign.data.id, "paused", NOW));
    const recipient = paused.db.recipients[0]!;
    expect(openChat(paused.db, OWNER, recipient.id, NOW).ok).toBe(false);
    const resumed = must(setCampaignStatus(paused.db, OWNER, campaign.data.id, "active", NOW));
    const stopped = must(setCampaignStatus(resumed.db, OWNER, campaign.data.id, "stopped", LATER));
    expect(openChat(stopped.db, OWNER, recipient.id, LATER).ok).toBe(false);
    expect(setCampaignStatus(stopped.db, OWNER, campaign.data.id, "active", LATER).ok).toBe(false);
    const opted = must(optOutContact(stopped.db, OWNER, first.data.id, "Asked to stop", LATER));
    expect(opted.db.contacts.find((contact) => contact.id === first.data.id)?.status).toBe("opted_out");
    expect(opted.db.recipients.find((item) => item.contactId === first.data.id)?.status).toBe("opted_out");
  });
});

describe("activity monitor", () => {
  it("warns on volume without describing a way to hide or pace sends automatically", () => {
    const logs: ActivityLog[] = Array.from({ length: CHAT_OPEN_WARNING_THRESHOLD }, (_, index) => ({
      id: `log-${index}`,
      ownerId: OWNER,
      action: "chat_opened",
      entityType: "campaign_recipient",
      entityId: null,
      metadata: { sent: false },
      createdAt: new Date(Date.parse("2026-12-01T10:00:00.000Z") - index * 1000).toISOString(),
    }));
    const snapshot = activitySnapshot(logs, new Date("2026-12-01T10:00:00.000Z"));
    expect(snapshot.warning).toContain("Slow down");
    expect(snapshot.warning?.toLowerCase()).not.toContain("jitter");
    expect(snapshot.manualConfirmsLastHour).toBe(0);
  });
});

describe("sample workspace", () => {
  it("loads fictional contacts only into an empty workspace", () => {
    const loaded = must(loadSampleWorkspace(workspace(), OWNER, NOW));
    expect(loaded.data.inserted).toBe(3);
    expect(summarize(loaded.db, OWNER).eligible).toBe(2);
    expect(loadSampleWorkspace(loaded.db, OWNER, NOW).ok).toBe(false);
  });
});
