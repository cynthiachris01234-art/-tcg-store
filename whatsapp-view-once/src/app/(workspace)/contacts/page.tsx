import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ContactsScreen } from "@/components/contacts-screen";
import { contactViews } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Contacts" };

export default async function ContactsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  return <ContactsScreen rows={contactViews(db, session.userId)} />;
}
