import type { ConsentRecord, Contact, OptOut } from "@/lib/types";

export interface Eligibility {
  eligible: boolean;
  status: Contact["status"];
  reason: string;
  consent: ConsentRecord | null;
}

export function latestConsent(records: ConsentRecord[]): ConsentRecord | null {
  const valid = records.filter((record) => record.source.trim() && record.consentedAt);
  if (valid.length === 0) return null;
  return [...valid].sort((a, b) => b.consentedAt.localeCompare(a.consentedAt))[0] ?? null;
}

export function isOptedOut(contact: Pick<Contact, "id" | "phoneE164" | "status">, optOuts: OptOut[]): boolean {
  if (contact.status === "opted_out") return true;
  return optOuts.some(
    (optOut) => optOut.phoneE164 === contact.phoneE164 || optOut.contactId === contact.id,
  );
}

export function eligibilityFor(
  contact: Contact,
  consents: ConsentRecord[],
  optOuts: OptOut[],
): Eligibility {
  const ownConsents = consents.filter((record) => record.contactId === contact.id);
  const ownOptOuts = optOuts.filter(
    (optOut) => optOut.contactId === contact.id || optOut.phoneE164 === contact.phoneE164,
  );
  const consent = latestConsent(ownConsents);

  if (isOptedOut(contact, ownOptOuts)) {
    return {
      eligible: false,
      status: "opted_out",
      reason: "On the opt-out list.",
      consent,
    };
  }

  if (!consent) {
    return {
      eligible: false,
      status: "ineligible",
      reason: "Consent source and date are required before this person can be queued.",
      consent: null,
    };
  }

  return {
    eligible: true,
    status: "eligible",
    reason: `Consent: ${consent.source}`,
    consent,
  };
}
