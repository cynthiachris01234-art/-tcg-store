import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GroupsScreen } from "@/components/groups-screen";
import { groupsFor, memberIds } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Groups" };

export default async function GroupsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const groups = groupsFor(db, session.userId);
  const membership = Object.fromEntries(groups.map((group) => [group.id, memberIds(db, group.id)]));
  const contacts = db.contacts
    .filter((contact) => contact.ownerId === session.userId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
  return <GroupsScreen groups={groups} contacts={contacts} membership={membership} />;
}
