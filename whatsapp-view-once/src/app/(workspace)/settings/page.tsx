import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/settings-form";
import { ensureProfile } from "@/lib/engine";
import { nowIso } from "@/lib/dates";
import { ownerProfile } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = ensureProfile(await readDatabase(session), session.userId, nowIso());
  const profile = ownerProfile(db, session.userId);
  if (!profile) redirect("/login");

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Settings</h2>
          <p className="muted">The business number is a workspace default. It is not stored as a credential and it is not sent to WhatsApp by this app.</p>
        </div>
      </div>
      <SettingsForm profile={profile} />
    </div>
  );
}
