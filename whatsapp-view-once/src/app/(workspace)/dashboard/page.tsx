import Link from "next/link";
import type { Metadata } from "next";
import { SampleButton } from "@/components/sample-button";
import { StatusPill } from "@/components/ui";
import { formatWhen } from "@/lib/dates";
import { ACTION_LABEL, CAMPAIGN_LABEL } from "@/lib/labels";
import { campaignSummaries, recentLogs, workspaceMetrics } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const { analytics, activity } = workspaceMetrics(db, session.userId, new Date());
  const campaigns = campaignSummaries(db, session.userId);
  const logs = recentLogs(db, session.userId, 6);
  const openCampaigns = campaigns.filter((item) => item.campaign.status === "active" || item.campaign.status === "paused");

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Dashboard</h2>
          <p className="muted">High Heaven distribution. Counts are operator records. Manually confirmed does not mean WhatsApp verified delivery.</p>
        </div>
      </div>
      <section className="grid-stats">
        <article className="card stat"><span>Contacts</span><strong>{analytics.totalContacts}</strong></article>
        <article className="card stat"><span>Eligible</span><strong>{analytics.eligible}</strong><em>Consent source and date on file</em></article>
        <article className="card stat"><span>Opted out</span><strong>{analytics.optedOut}</strong></article>
        <article className="card stat"><span>Campaigns</span><strong>{analytics.campaigns}</strong></article>
        <article className="card stat"><span>Pending recipients</span><strong>{analytics.pendingRecipients}</strong><em>Still waiting in active or paused queues</em></article>
        <article className="card stat"><span>Manually confirmed</span><strong>{analytics.manuallyCompletedSends}</strong><em>Your confirmation, not a delivery receipt</em></article>
        <article className="card stat"><span>Replies</span><strong>{analytics.replies}</strong><em>Reported by you</em></article>
        <article className="card stat"><span>Chats opened</span><strong>{analytics.chatsOpened}</strong><em>Not sent</em></article>
      </section>
      {activity.warning ? <div className="banner banner-warn">{activity.warning}</div> : null}
      <div className="split">
        <section className="card" style={{ padding: "1rem" }}>
          <h3 style={{ marginTop: 0 }}>Open queues</h3>
          {openCampaigns.length === 0 ? <p className="muted">No active queue. Create a campaign when you are ready to send by hand.</p> : null}
          <div className="stack">
            {openCampaigns.map((item) => (
              <Link key={item.campaign.id} href={`/campaigns/${item.campaign.id}`} className="row" style={{ justifyContent: "space-between" }}>
                <span>{item.campaign.name}</span>
                <StatusPill status={item.campaign.status} label={CAMPAIGN_LABEL[item.campaign.status]} />
              </Link>
            ))}
          </div>
          {session.mode === "preview" && analytics.totalContacts === 0 ? <SampleButton /> : null}
        </section>
        <section className="card" style={{ padding: "1rem" }}>
          <h3 style={{ marginTop: 0 }}>Recent activity</h3>
          <ul className="stack" style={{ paddingLeft: "1rem" }}>
            {logs.map((log) => (
              <li key={log.id}>
                <strong>{ACTION_LABEL[log.action] ?? log.action}</strong>
                <div className="muted">{formatWhen(log.createdAt)}</div>
              </li>
            ))}
          </ul>
          {logs.length === 0 ? <p className="muted">No activity yet.</p> : null}
        </section>
      </div>
    </div>
  );
}
