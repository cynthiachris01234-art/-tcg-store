import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { recordsFromCsv, recordsFromXlsx } from "@/lib/spreadsheet";

describe("spreadsheets", () => {
  it("reads a CSV header into contact fields", () => {
    const parsed = recordsFromCsv(
      "name,phone,consent_source,consent_date\nAmina Ngo,677123456,Shop,2026-11-01\n",
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows[0]).toMatchObject({
      fullName: "Amina Ngo",
      phoneRaw: "677123456",
      consentSource: "Shop",
      consentDate: "2026-11-01",
    });
  });

  it("reads an xlsx sheet", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Contacts");
    sheet.addRow(["full name", "whatsapp number", "consent source", "consent date"]);
    sheet.addRow(["Jean-Paul Mbarga", "+237690000001", "Website form", "2026-11-15"]);
    const buffer = await workbook.xlsx.writeBuffer();
    const parsed = await recordsFromXlsx(buffer as unknown as Buffer);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows[0]?.fullName).toBe("Jean-Paul Mbarga");
    expect(parsed.rows[0]?.phoneRaw).toBe("+237690000001");
  });
});
