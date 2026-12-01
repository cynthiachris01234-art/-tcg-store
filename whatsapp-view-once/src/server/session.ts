import "server-only";
import { headers } from "next/headers";
import { getIdentity } from "../../cursor/identity";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Session } from "@/lib/types";

export async function getSession(): Promise<Session | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return {
      userId: data.user.id,
      email: data.user.email ?? "",
      mode: "supabase",
      simulated: false,
    };
  }

  const identity = await getIdentity(await headers());
  if (!identity.verified || identity.kind !== "person") return null;
  return {
    userId: identity.sub,
    email: identity.email || identity.name,
    mode: "cursor",
    simulated: identity.simulated,
  };
}
