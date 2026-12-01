import { MAX_IMPORT_BYTES } from "@/lib/constants";
import { classifyRows, countOutcomes, type MappedRow } from "@/lib/import-rows";
import { recordsFromCsv, recordsFromXlsx } from "@/lib/spreadsheet";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";
import { nowIso } from "@/lib/dates";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ ok: false, error: "Choose a CSV or Excel file." }, { status: 400 });
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return Response.json({ ok: false, error: "File is larger than 5 MB." }, { status: 400 });
  }

  const name = file.name.toLowerCase();
  let parsed: { ok: true; rows: MappedRow[] } | { ok: false; error: string };
  if (name.endsWith(".csv")) {
    parsed = recordsFromCsv(await file.text());
  } else if (name.endsWith(".xlsx")) {
    parsed = await recordsFromXlsx(await file.arrayBuffer());
  } else {
    return Response.json(
      { ok: false, error: "Use a .csv or .xlsx file. Older .xls workbooks need to be saved as .xlsx." },
      { status: 400 },
    );
  }
  if (!parsed.ok) return Response.json(parsed, { status: 400 });

  const db = await readDatabase(session);
  const profile = db.profiles.find((item) => item.id === session.userId);
  const rows = classifyRows(parsed.rows, {
    defaultCallingCode: profile?.defaultCountryCode ?? "+237",
    existingPhones: new Set(db.contacts.filter((contact) => contact.ownerId === session.userId).map((contact) => contact.phoneE164)),
    optedOutPhones: new Set(db.optOuts.filter((optOut) => optOut.ownerId === session.userId).map((optOut) => optOut.phoneE164)),
    now: new Date(nowIso()),
  });

  return Response.json({
    ok: true,
    rows,
    counts: countOutcomes(rows),
    sourceRows: parsed.rows,
  });
}
