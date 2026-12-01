import ExcelJS from "exceljs";
import Papa from "papaparse";
import { MAX_IMPORT_ROWS } from "@/lib/constants";
import { mapRecord, type MappedRow } from "@/lib/import-rows";

function asRecords(rows: Record<string, unknown>[]): MappedRow[] {
  return rows.flatMap((row) => {
    const mapped = mapRecord(row);
    return mapped ? [mapped] : [];
  });
}

export function recordsFromCsv(text: string): { ok: true; rows: MappedRow[] } | { ok: false; error: string } {
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return { ok: false, error: parsed.errors[0]?.message ?? "The CSV could not be read." };
  }
  const rows = asRecords(parsed.data);
  if (rows.length === 0) return { ok: false, error: "No contact rows found. Include a header row." };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { ok: false, error: `Imports are limited to ${MAX_IMPORT_ROWS} rows.` };
  }
  return { ok: true, rows };
}

export async function recordsFromXlsx(
  data: ArrayBuffer | Buffer,
): Promise<{ ok: true; rows: MappedRow[] } | { ok: false; error: string }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(data as unknown as ExcelJS.Buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return { ok: false, error: "The workbook has no sheets." };

  const headers: string[] = [];
  const records: Record<string, unknown>[] = [];
  sheet.eachRow((row, rowNumber) => {
    const values = row.values as unknown[];
    if (rowNumber === 1) {
      for (let index = 1; index < values.length; index += 1) {
        headers.push(String(values[index] ?? "").trim());
      }
      return;
    }
    const record: Record<string, unknown> = {};
    let any = false;
    for (let index = 1; index < values.length; index += 1) {
      const header = headers[index - 1] || `column_${index}`;
      record[header] = values[index];
      if (values[index] != null && String(values[index]).trim()) any = true;
    }
    if (any) records.push(record);
  });

  const rows = asRecords(records);
  if (rows.length === 0) return { ok: false, error: "No contact rows found. Include a header row." };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { ok: false, error: `Imports are limited to ${MAX_IMPORT_ROWS} rows.` };
  }
  return { ok: true, rows };
}
