import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CampaignCreateScreen } from "@/components/campaign-create-screen";
import { contactViews, groupsFor } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Create campaign" };

export default async function NewCampaignPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const groups = groupsFor(db, session.userId);
  const contacts = contactViews(db, session.userId).map((row) => ({
    id: row.contact.id,
    fullName: row.contact.fullName,
    phoneE164: row.contact.phoneE164,
    status: row.status,
  }));
  return <CampaignCreateScreen groups={groups} contacts={contacts} />;
}
