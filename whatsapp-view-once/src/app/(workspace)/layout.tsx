import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { formatPhone } from "@/lib/phone";
import { ownerProfile } from "@/lib/selectors";
import { readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await readDatabase(session);
  const profile = ownerProfile(db, session.userId);
  return (
    <Shell
      email={session.email}
      mode={session.mode}
      simulated={session.simulated}
      businessName={profile?.businessName ?? "High Heaven"}
      businessWhatsapp={profile ? formatPhone(profile.businessWhatsapp) : "+237 682 774 178"}
    >
      {children}
    </Shell>
  );
}
