import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-only escape hatch. The campaign manager does not use this for operator requests.
 * Row Level Security on the user session is the access path. Never import this file from a Client Component.
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    throw new Error("The service-role client is not configured.");
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
