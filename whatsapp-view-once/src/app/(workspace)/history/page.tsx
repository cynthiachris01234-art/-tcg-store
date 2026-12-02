import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusPill } from "@/components/ui";
import { formatWhen } from "@/lib/dates";
import { CAMPAIGN_LABEL } from "@/lib/labels";
import { campaignSummaries } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const campaigns = campaignSummaries(db, session.userId);

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>History</h2>
          <p className="muted">Past and current campaigns. Confirmed means you recorded a send. It does not mean WhatsApp confirmed delivery.</p>
        </div>
      </div>
      <section className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Campaign</th>
              <th>Status</th>
              <th>Queue</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((item) => (
              <tr key={item.campaign.id}>
                <td>
                  <Link href={`/campaigns/${item.campaign.id}`}>{item.campaign.name}</Link>
                  <div className="muted">{item.campaign.videoFilename}</div>
                </td>
                <td><StatusPill status={item.campaign.status} label={CAMPAIGN_LABEL[item.campaign.status]} /></td>
                <td className="muted">
                  {item.total} people · {item.confirmed} confirmed by you · {item.failed} failed · {item.skipped} skipped
                </td>
                <td>{formatWhen(item.campaign.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {campaigns.length === 0 ? <p className="muted" style={{ padding: "1rem" }}>No campaigns yet.</p> : null}
      </section>
    </div>
  );
}
