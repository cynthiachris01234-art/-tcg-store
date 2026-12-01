import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatWhen } from "@/lib/dates";
import { ACTION_LABEL } from "@/lib/labels";
import { recentLogs } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Security and audit" };

export default async function SecurityPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const logs = recentLogs(db, session.userId, 200);

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Security and audit</h2>
          <p className="muted">What this workspace records, and what it refuses to do.</p>
        </div>
      </div>
      <section className="card stack" style={{ padding: "1rem" }}>
        <p>Each admin session only reads and writes rows owned by that account. Postgres row-level security enforces the same rule when Supabase is connected.</p>
        <p>The service-role key is server-only. It is not part of operator requests, and it is never given a public env name.</p>
        <p>Opening a WhatsApp chat writes “chat opened”. It does not write a send. A send exists only after you check the attestation and the server stores that time.</p>
        <p>Failed recipients stay failed. There is no automatic retry. Emergency stop locks the queue. This app does not use the WhatsApp Cloud API, WhatsApp Web, or unofficial automation to send view-once videos.</p>
        <p className="muted">
          Signed in as {session.email} (
          {session.mode === "cursor" ? (session.simulated ? "simulated dev viewer" : "Cursor account") : "Supabase Auth"}).
        </p>
      </section>
      <section className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Action</th>
              <th>Record</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{formatWhen(log.createdAt)}</td>
                <td>{ACTION_LABEL[log.action] ?? log.action}</td>
                <td className="muted">{log.entityType}</td>
                <td className="muted">{JSON.stringify(log.metadata)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 ? <p className="muted" style={{ padding: "1rem" }}>No audit events yet.</p> : null}
      </section>
    </div>
  );
}
