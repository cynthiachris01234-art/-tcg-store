import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { QueueScreen } from "@/components/queue-screen";
import { queueRows, workspaceMetrics } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Queue" };

export default async function CampaignQueuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const campaign = db.campaigns.find((item) => item.id === id && item.ownerId === session.userId);
  if (!campaign) notFound();
  const metrics = workspaceMetrics(db, session.userId, new Date());
  return (
    <QueueScreen
      campaign={campaign}
      rows={queueRows(db, session.userId, campaign.id)}
      chatsOpenedLastHour={metrics.activity.chatsOpenedLastHour}
      manualConfirmsLastHour={metrics.activity.manualConfirmsLastHour}
      warning={metrics.activity.warning}
    />
  );
}
