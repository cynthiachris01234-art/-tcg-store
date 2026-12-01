import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";
import { DEFAULT_COUNTRY_CODE, DEFAULT_REGION } from "@/lib/constants";

export interface ValidPhone {
  ok: true;
  e164: string;
  international: string;
  country?: CountryCode;
}

export interface InvalidPhone {
  ok: false;
  error: string;
}

export function regionForCallingCode(callingCode: string): CountryCode | undefined {
  const digits = callingCode.replace(/\D/g, "");
  if (!digits) return undefined;
  if (digits === "237") return DEFAULT_REGION;
  const matches = getCountries().filter((country) => getCountryCallingCode(country) === digits);
  return matches.length === 1 ? matches[0] : undefined;
}

export function normalizePhone(
  input: string,
  defaultCallingCode: string = DEFAULT_COUNTRY_CODE,
): ValidPhone | InvalidPhone {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: "Phone number is empty." };
  }

  const parsed = trimmed.startsWith("+")
    ? parsePhoneNumberFromString(trimmed)
    : parsePhoneNumberFromString(trimmed, regionForCallingCode(defaultCallingCode));

  if (!parsed || !parsed.isValid()) {
    return {
      ok: false,
      error: `Enter a valid phone number. Numbers without a country code use ${defaultCallingCode}.`,
    };
  }

  return {
    ok: true,
    e164: parsed.number,
    international: parsed.formatInternational(),
    country: parsed.country,
  };
}

export function formatPhone(e164: string): string {
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return e164;
  // Cameroon numbers are shown as +237 682 774 178, the grouping High Heaven uses.
  if (parsed.country === "CM" && parsed.nationalNumber.length === 9) {
    const national = parsed.nationalNumber;
    return `+237 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
  }
  return parsed.formatInternational();
}
