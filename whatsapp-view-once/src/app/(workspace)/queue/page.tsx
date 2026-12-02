import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusPill } from "@/components/ui";
import { CAMPAIGN_LABEL } from "@/lib/labels";
import { campaignSummaries } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Queue" };

export default async function QueueIndexPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const campaigns = campaignSummaries(db, session.userId);
  const rank = (status: string) => (status === "active" ? 0 : status === "paused" ? 1 : 2);
  const arranged = [...campaigns].sort((a, b) => {
    const order = rank(a.campaign.status) - rank(b.campaign.status);
    if (order !== 0) return order;
    return b.campaign.createdAt.localeCompare(a.campaign.createdAt);
  });
  const open = arranged.filter((item) => item.campaign.status === "active" || item.campaign.status === "paused");

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Queue</h2>
          <p className="muted">Work one person at a time. Opening a chat never marks a video as sent.</p>
        </div>
        <Link className="btn btn-primary" href="/campaigns/new">New campaign</Link>
      </div>
      {open.length === 0 ? <p className="muted">No open queue.</p> : null}
      <div className="stack">
        {arranged.map((item) => (
          <Link key={item.campaign.id} href={`/campaigns/${item.campaign.id}`} className="card" style={{ padding: "1rem", textDecoration: "none" }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{item.campaign.name}</strong>
              <StatusPill status={item.campaign.status} label={CAMPAIGN_LABEL[item.campaign.status]} />
            </div>
            <p className="muted">
              {item.pending} pending · {item.chatOpened} chats opened, not sent · {item.confirmed} confirmed by you · {item.replied} replies · {item.failed} failed
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
