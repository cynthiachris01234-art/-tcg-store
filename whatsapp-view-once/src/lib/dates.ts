import { ACTIVITY_TIME_ZONE } from "@/lib/constants";

export function nowIso(): string {
  return new Date().toISOString();
}

export function doualaDateString(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ACTIVITY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function startOfDoualaDay(instant: Date): number {
  return Date.parse(`${doualaDateString(instant)}T00:00:00+01:00`);
}

export function parseConsentDate(
  value: string,
  now: Date,
): { ok: true; iso: string; day: string } | { ok: false; error: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return { ok: false, error: "Use a consent date in YYYY-MM-DD format." };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const stamped = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    stamped.getUTCFullYear() !== year ||
    stamped.getUTCMonth() !== month - 1 ||
    stamped.getUTCDate() !== day
  ) {
    return { ok: false, error: "That consent date is not a real calendar day." };
  }
  const dayString = `${match[1]}-${match[2]}-${match[3]}`;
  if (dayString > doualaDateString(now)) {
    return { ok: false, error: "Consent date cannot be in the future." };
  }
  return { ok: true, iso: stamped.toISOString(), day: dayString };
}

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: ACTIVITY_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
  return `${formatted} WAT`;
}

export function consentDay(iso: string): string {
  return doualaDateString(new Date(iso));
}
