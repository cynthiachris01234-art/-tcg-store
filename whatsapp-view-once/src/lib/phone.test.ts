import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "@/lib/phone";

describe("phone numbers", () => {
  it("formats Cameroon numbers the way High Heaven writes them", () => {
    expect(formatPhone("+237682774178")).toBe("+237 682 774 178");
    expect(formatPhone("+237677123456")).toBe("+237 677 123 456");
  });

  it("keeps other countries in international format", () => {
    const parsed = normalizePhone("+33612345678");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(formatPhone(parsed.e164)).toBe("+33 6 12 34 56 78");
  });
});
