import { eligibilityFor } from "@/lib/eligibility";
import type { AnalyticsSummary, Database } from "@/lib/types";

export function summarize(db: Database, ownerId: string): AnalyticsSummary {
  const contacts = db.contacts.filter((contact) => contact.ownerId === ownerId);
  const optOuts = db.optOuts.filter((optOut) => optOut.ownerId === ownerId);
  const consents = db.consents.filter((consent) => consent.ownerId === ownerId);
  const campaigns = db.campaigns.filter((campaign) => campaign.ownerId === ownerId);
  const recipients = db.recipients.filter((recipient) => recipient.ownerId === ownerId);
  const openCampaignIds = new Set(
    campaigns.filter((campaign) => campaign.status === "active" || campaign.status === "paused").map((campaign) => campaign.id),
  );

  let eligible = 0;
  let optedOut = 0;
  for (const contact of contacts) {
    const result = eligibilityFor(contact, consents, optOuts);
    if (result.status === "opted_out") optedOut += 1;
    else if (result.eligible) eligible += 1;
  }

  return {
    totalContacts: contacts.length,
    eligible,
    optedOut,
    campaigns: campaigns.length,
    pendingRecipients: recipients.filter(
      (recipient) =>
        openCampaignIds.has(recipient.campaignId) &&
        (recipient.status === "pending" || recipient.status === "chat_opened"),
    ).length,
    manuallyCompletedSends: recipients.filter((recipient) => recipient.manuallyConfirmedAt).length,
    replies: recipients.filter((recipient) => recipient.status === "replied").length,
    chatsOpened: recipients.filter((recipient) => recipient.chatOpenedAt).length,
    failed: recipients.filter((recipient) => recipient.status === "failed").length,
    skipped: recipients.filter((recipient) => recipient.status === "skipped").length,
  };
}
