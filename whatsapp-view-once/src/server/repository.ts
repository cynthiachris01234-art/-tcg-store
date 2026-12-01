import "server-only";
import { nowIso } from "@/lib/dates";
import { ensureProfile, type EngineResult } from "@/lib/engine";
import type { ActionResult, Database, Session } from "@/lib/types";
import { withPreviewDatabase } from "@/server/preview-store";
import { loadSupabaseDatabase, persistSupabaseDatabase } from "@/server/supabase-store";

export async function readDatabase(session: Session): Promise<Database> {
  const now = nowIso();
  if (session.mode === "preview") {
    return withPreviewDatabase((db) => {
      const next = ensureProfile(db, session.userId, now);
      return { db: next, write: next !== db, result: next };
    });
  }
  const loaded = await loadSupabaseDatabase(session.userId);
  const next = ensureProfile(loaded, session.userId, now);
  if (next !== loaded) await persistSupabaseDatabase(loaded, next);
  return next;
}

export async function mutateDatabase<T>(
  session: Session,
  fn: (db: Database, now: string) => EngineResult<T>,
): Promise<ActionResult<T>> {
  const now = nowIso();
  try {
    if (session.mode === "preview") {
      return await withPreviewDatabase<ActionResult<T>>((db) => {
        const ready = ensureProfile(db, session.userId, now);
        const result = fn(ready, now);
        if (!result.ok) {
          const failure: ActionResult<T> = { ok: false, error: result.error };
          return { db: ready, write: ready !== db, result: failure };
        }
        const success: ActionResult<T> = { ok: true, data: result.data };
        return { db: result.db, write: true, result: success };
      });
    }

    const loaded = await loadSupabaseDatabase(session.userId);
    const ready = ensureProfile(loaded, session.userId, now);
    const result = fn(ready, now);
    if (!result.ok) {
      if (ready !== loaded) await persistSupabaseDatabase(loaded, ready);
      return { ok: false, error: result.error };
    }
    await persistSupabaseDatabase(loaded, result.db);
    return { ok: true, data: result.data };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The workspace could not be saved.";
    return { ok: false, error: message };
  }
}
