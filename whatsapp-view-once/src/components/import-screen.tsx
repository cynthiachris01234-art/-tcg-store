"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MappedRow } from "@/lib/import-rows";
import { formatPhone } from "@/lib/phone";
import type { ClassifiedRow } from "@/lib/types";
import { commitImportAction } from "@/server/actions";
import { Button } from "@/components/ui";

interface PreviewResponse {
  ok: true;
  rows: ClassifiedRow[];
  counts: Record<ClassifiedRow["outcome"], number>;
  sourceRows: MappedRow[];
}

export function ImportScreen() {
  const router = useRouter();
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPending(true);
    setError(null);
    setDone(null);
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/import/preview", { method: "POST", body });
    const payload = (await response.json()) as PreviewResponse | { ok: false; error: string };
    setPending(false);
    if (!payload.ok) {
      setPreview(null);
      setError(payload.error);
      return;
    }
    setPreview(payload);
  }

  async function commit() {
    if (!preview) return;
    setPending(true);
    setError(null);
    const result = await commitImportAction(preview.sourceRows);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDone(`Imported ${result.data.imported} contacts. Duplicates were not added again.`);
    setPreview(null);
    router.refresh();
  }

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Import</h2>
          <p className="muted">CSV or Excel. Duplicates are removed. Rows without both a consent source and date stay ineligible.</p>
        </div>
        <a className="btn btn-secondary" href="/templates/contacts-template.csv">
          Download template
        </a>
      </div>
      <section className="card stack" style={{ padding: "1rem" }}>
        <label className="field">
          <span>Spreadsheet</span>
          <input
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
        </label>
        <p className="help">Columns: name, phone, consent_source, consent_date, notes, group. Cameroon numbers can omit +237.</p>
        {error ? <p className="error">{error}</p> : null}
        {done ? <p>{done}</p> : null}
      </section>
      {preview ? (
        <section className="card stack" style={{ padding: "1rem" }}>
          <div className="row">
            <strong>{preview.counts.eligible} eligible</strong>
            <span>{preview.counts.ineligible} missing consent</span>
            <span>{preview.counts.opted_out} opted out</span>
            <span>{preview.counts.duplicate} duplicates removed</span>
            <span>{preview.counts.rejected} rejected</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Name</th>
                  <th>Number</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 200).map((row) => (
                  <tr key={`${row.line}-${row.phoneRaw}`}>
                    <td>{row.line}</td>
                    <td>{row.fullName || "—"}</td>
                    <td>{row.phoneE164 ? formatPhone(row.phoneE164) : row.phoneRaw}</td>
                    <td>
                      {row.outcome}
                      <div className="muted">{row.message}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button type="button" disabled={pending} onClick={() => void commit()}>
            {pending ? "Importing…" : "Import these rows"}
          </Button>
        </section>
      ) : null}
    </div>
  );
}
