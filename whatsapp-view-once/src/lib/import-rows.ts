import { parseConsentDate } from "@/lib/dates";
import { dedupeByPhone } from "@/lib/duplicates";
import { normalizePhone } from "@/lib/phone";
import type { ClassifiedRow } from "@/lib/types";

export interface MappedRow {
  fullName: string;
  phoneRaw: string;
  consentSource: string;
  consentDate: string;
  notes: string;
  groupName: string;
}

const HEADER_FIELDS: Record<string, keyof MappedRow> = {
  name: "fullName",
  "full name": "fullName",
  fullname: "fullName",
  contact: "fullName",
  "contact name": "fullName",
  phone: "phoneRaw",
  "phone number": "phoneRaw",
  phonenumber: "phoneRaw",
  mobile: "phoneRaw",
  whatsapp: "phoneRaw",
  "whatsapp number": "phoneRaw",
  number: "phoneRaw",
  "consent source": "consentSource",
  consentsource: "consentSource",
  source: "consentSource",
  "consent date": "consentDate",
  consentdate: "consentDate",
  "consented at": "consentDate",
  date: "consentDate",
  notes: "notes",
  note: "notes",
  group: "groupName",
  "group name": "groupName",
  groupname: "groupName",
};

function headerKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function cell(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (typeof value === "object") {
    const record = value as { text?: unknown; result?: unknown };
    if (record.text != null) return cell(record.text);
    if (record.result != null) return cell(record.result);
  }
  return String(value).trim();
}

export function mapRecord(record: Record<string, unknown>): MappedRow | null {
  const mapped: MappedRow = {
    fullName: "",
    phoneRaw: "",
    consentSource: "",
    consentDate: "",
    notes: "",
    groupName: "",
  };
  let saw = false;
  for (const [key, raw] of Object.entries(record)) {
    const field = HEADER_FIELDS[headerKey(key)];
    if (!field) continue;
    const value = cell(raw);
    if (value) saw = true;
    mapped[field] = value;
  }
  if (!saw || (!mapped.fullName && !mapped.phoneRaw && !mapped.consentSource && !mapped.groupName)) {
    return null;
  }
  return mapped;
}

export interface ImportContext {
  defaultCallingCode: string;
  existingPhones: Set<string>;
  optedOutPhones: Set<string>;
  now: Date;
}

export function classifyRows(rows: MappedRow[], context: ImportContext): ClassifiedRow[] {
  const classified: ClassifiedRow[] = [];
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const line = index + 2;
    const base = {
      line,
      fullName: row.fullName,
      phoneRaw: row.phoneRaw,
      phoneE164: null as string | null,
      consentSource: row.consentSource,
      consentDate: row.consentDate,
      notes: row.notes,
      groupName: row.groupName,
    };

    if (!row.fullName) {
      classified.push({ ...base, outcome: "rejected", message: "Name is required." });
      return;
    }

    const phone = normalizePhone(row.phoneRaw, context.defaultCallingCode);
    if (!phone.ok) {
      classified.push({ ...base, outcome: "rejected", message: phone.error });
      return;
    }

    if (seen.has(phone.e164) || context.existingPhones.has(phone.e164)) {
      classified.push({
        ...base,
        phoneE164: phone.e164,
        outcome: "duplicate",
        message: "Duplicate number removed. The first copy is kept.",
      });
      return;
    }
    seen.add(phone.e164);

    const hasSource = row.consentSource.trim().length > 0;
    const hasDate = row.consentDate.trim().length > 0;
    if (hasSource !== hasDate) {
      classified.push({
        ...base,
        phoneE164: phone.e164,
        outcome: "rejected",
        message: "Consent needs both a source and a date, or leave both empty.",
      });
      return;
    }

    if (context.optedOutPhones.has(phone.e164)) {
      classified.push({
        ...base,
        phoneE164: phone.e164,
        outcome: "opted_out",
        message: "Imported onto the opt-out list. They will not be queued.",
      });
      return;
    }

    if (!hasSource) {
      classified.push({
        ...base,
        phoneE164: phone.e164,
        outcome: "ineligible",
        message: "Imported without consent. Not eligible until a source and date are recorded.",
      });
      return;
    }

    const consent = parseConsentDate(row.consentDate, context.now);
    if (!consent.ok) {
      classified.push({
        ...base,
        phoneE164: phone.e164,
        outcome: "rejected",
        message: consent.error,
      });
      return;
    }

    classified.push({
      ...base,
      phoneE164: phone.e164,
      consentDate: consent.day,
      outcome: "eligible",
      message: "Ready. Consent is on file.",
    });
  });

  return classified;
}

export function countOutcomes(rows: ClassifiedRow[]): Record<ClassifiedRow["outcome"], number> {
  return {
    eligible: rows.filter((row) => row.outcome === "eligible").length,
    ineligible: rows.filter((row) => row.outcome === "ineligible").length,
    opted_out: rows.filter((row) => row.outcome === "opted_out").length,
    duplicate: rows.filter((row) => row.outcome === "duplicate").length,
    rejected: rows.filter((row) => row.outcome === "rejected").length,
  };
}

export function uniquePhones(rows: ClassifiedRow[]): { unique: ClassifiedRow[]; duplicateCount: number } {
  return dedupeByPhone(
    rows.flatMap((row) => (row.phoneE164 ? [{ ...row, phoneE164: row.phoneE164 }] : [])),
  );
}
