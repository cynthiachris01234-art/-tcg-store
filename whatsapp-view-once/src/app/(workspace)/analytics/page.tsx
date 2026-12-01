import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { workspaceMetrics } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const { analytics, activity } = workspaceMetrics(db, session.userId, new Date());
  const cards = [
    ["Total contacts", analytics.totalContacts, "Everyone saved in this workspace."],
    ["Eligible", analytics.eligible, "Consent source and date recorded, and not opted out."],
    ["Opted out", analytics.optedOut, "Do not queue these numbers."],
    ["Campaigns", analytics.campaigns, "Including paused, stopped, and completed."],
    ["Pending recipients", analytics.pendingRecipients, "Pending or chat-opened in an active or paused campaign."],
    ["Manually completed sends", analytics.manuallyCompletedSends, "You confirmed a send. Delivery was not verified."],
    ["Replies", analytics.replies, "You recorded a reply. A reply is not proof the view-once video was delivered."],
    ["Chats opened", analytics.chatsOpened, "wa.me was opened. This is not a send."],
    ["Failed", analytics.failed, "Left failed. There is no automatic retry."],
    ["Skipped", analytics.skipped, "You skipped them."],
  ] as const;

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Analytics</h2>
          <p className="muted">Activity is shown so you can pace yourself. The app does not try to evade WhatsApp limits.</p>
        </div>
      </div>
      <section className="grid-stats">
        {cards.map(([label, value, note]) => (
          <article key={label} className="card stat">
            <span>{label}</span>
            <strong>{value}</strong>
            <em>{note}</em>
          </article>
        ))}
      </section>
      <section className="card stack" style={{ padding: "1rem" }}>
        <h3 style={{ margin: 0 }}>Rate and activity</h3>
        <p>Chats opened in the last hour: {activity.chatsOpenedLastHour}</p>
        <p>Manual confirms in the last hour: {activity.manualConfirmsLastHour}</p>
        <p>Chats opened today (Cameroon, WAT): {activity.chatsOpenedToday}</p>
        <p>Manual confirms today (Cameroon, WAT): {activity.manualConfirmsToday}</p>
        {activity.warning ? <div className="banner banner-warn">{activity.warning}</div> : <p className="muted">No volume warning right now. Follow WhatsApp&apos;s own limits anyway.</p>}
      </section>
    </div>
  );
}
