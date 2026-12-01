import "server-only";
import { cookies } from "next/headers";
import { PREVIEW_COOKIE, PREVIEW_USER_ID } from "@/lib/constants";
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
    };
  }

  const jar = await cookies();
  if (jar.get(PREVIEW_COOKIE)?.value !== "1") return null;
  return {
    userId: PREVIEW_USER_ID,
    email: "preview@highheaven.local",
    mode: "preview",
  };
}
