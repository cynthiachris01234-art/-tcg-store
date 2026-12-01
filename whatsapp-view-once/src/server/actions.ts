"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PREVIEW_COOKIE } from "@/lib/constants";
import {
  applyImport,
  buildAudience,
  confirmSent,
  createCampaign,
  createContact,
  createGroup,
  deleteContact,
  deleteGroup,
  loadSampleWorkspace,
  markFailed,
  markReplied,
  openChat,
  optOutContact,
  setCampaignStatus,
  setGroupMembers,
  skipRecipient,
  updateContact,
  updateSettings,
} from "@/lib/engine";
import { isSupabaseConfigured } from "@/lib/env";
import type { MappedRow } from "@/lib/import-rows";
import {
  authSchema,
  campaignFormSchema,
  confirmSentSchema,
  firstZodError,
  noteActionSchema,
  type CampaignFormValues,
  type ContactFormValues,
  type GroupFormValues,
  type SettingsFormValues,
} from "@/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { whatsAppChatLink } from "@/lib/wa";
import { mutateDatabase, readDatabase } from "@/server/repository";
import { getSession } from "@/server/session";

function refresh() {
  revalidatePath("/", "layout");
}

async function requireSession(): Promise<ActionResult<NonNullable<Awaited<ReturnType<typeof getSession>>>>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in required." };
  return { ok: true, data: session };
}

export async function signInAction(input: { email: string; password: string }): Promise<ActionResult<null>> {
  const parsed = authSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstZodError(parsed.error) };
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Add Supabase env vars before using email sign-in. Local preview is separate." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase Auth is not configured." };
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: error.message };
  redirect("/dashboard");
}

export async function signUpAction(
  input: { email: string; password: string },
): Promise<ActionResult<{ needsEmailConfirmation: boolean }>> {
  const parsed = authSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstZodError(parsed.error) };
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Add Supabase env vars before creating an account." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Supabase Auth is not configured." };
  const { data, error } = await supabase.auth.signUp(parsed.data);
  if (error) return { ok: false, error: error.message };
  if (!data.session) return { ok: true, data: { needsEmailConfirmation: true } };
  redirect("/dashboard");
}

export async function startPreviewAction(): Promise<ActionResult<null>> {
  if (isSupabaseConfigured()) {
    return { ok: false, error: "This deployment uses Supabase Auth. Local preview is turned off." };
  }
  const jar = await cookies();
  jar.set(PREVIEW_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
  } else {
    const jar = await cookies();
    jar.delete(PREVIEW_COOKIE);
  }
  redirect("/login");
}

export async function createContactAction(input: ContactFormValues) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => createContact(db, session.data.userId, input, now));
  if (result.ok) refresh();
  return result;
}

export async function updateContactAction(contactId: string, input: ContactFormValues) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    updateContact(db, session.data.userId, contactId, input, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function deleteContactAction(contactId: string) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => deleteContact(db, session.data.userId, contactId, now));
  if (result.ok) refresh();
  return result;
}

export async function optOutContactAction(contactId: string, reason: string) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    optOutContact(db, session.data.userId, contactId, reason, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function createGroupAction(input: GroupFormValues) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => createGroup(db, session.data.userId, input, now));
  if (result.ok) refresh();
  return result;
}

export async function deleteGroupAction(groupId: string) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => deleteGroup(db, session.data.userId, groupId, now));
  if (result.ok) refresh();
  return result;
}

export async function setGroupMembersAction(groupId: string, contactIds: string[]) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    setGroupMembers(db, session.data.userId, groupId, contactIds, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function commitImportAction(rows: MappedRow[]) {
  const session = await requireSession();
  if (!session.ok) return session;
  if (!Array.isArray(rows) || rows.length > 5000) return { ok: false as const, error: "Import is empty or too large." };
  const result = await mutateDatabase(session.data, (db, now) => applyImport(db, session.data.userId, rows, now));
  if (result.ok) refresh();
  return result.ok ? { ok: true as const, data: { imported: result.data.imported } } : result;
}

export async function previewAudienceAction(input: { groupIds: string[]; contactIds: string[] }) {
  const session = await requireSession();
  if (!session.ok) return session;
  try {
    const db = await readDatabase(session.data);
    return { ok: true as const, data: buildAudience(db, session.data.userId, input.groupIds ?? [], input.contactIds ?? []) };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not preview the audience." };
  }
}

export async function createCampaignAction(input: CampaignFormValues) {
  const parsed = campaignFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: firstZodError(parsed.error) };
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => createCampaign(db, session.data.userId, parsed.data, now));
  if (result.ok) refresh();
  return result;
}

export async function setCampaignStatusAction(
  campaignId: string,
  status: "paused" | "active" | "cancelled" | "stopped",
) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    setCampaignStatus(db, session.data.userId, campaignId, status, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function openChatAction(recipientId: string) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => openChat(db, session.data.userId, recipientId, now));
  if (!result.ok) return result;
  refresh();
  return {
    ok: true as const,
    data: { url: whatsAppChatLink(result.data.urlPhone), alreadyOpen: result.data.alreadyOpen },
  };
}

export async function confirmSentAction(input: { recipientId: string; attestation: boolean }) {
  const parsed = confirmSentSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: firstZodError(parsed.error) };
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    confirmSent(db, session.data.userId, parsed.data.recipientId, parsed.data.attestation, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function markRepliedAction(recipientId: string) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => markReplied(db, session.data.userId, recipientId, now));
  if (result.ok) refresh();
  return result;
}

export async function markFailedAction(input: { recipientId: string; note: string }) {
  const parsed = noteActionSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: firstZodError(parsed.error) };
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    markFailed(db, session.data.userId, parsed.data.recipientId, parsed.data.note, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function skipRecipientAction(input: { recipientId: string; note: string }) {
  const parsed = noteActionSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: firstZodError(parsed.error) };
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) =>
    skipRecipient(db, session.data.userId, parsed.data.recipientId, parsed.data.note, now),
  );
  if (result.ok) refresh();
  return result;
}

export async function updateSettingsAction(input: SettingsFormValues) {
  const session = await requireSession();
  if (!session.ok) return session;
  const result = await mutateDatabase(session.data, (db, now) => updateSettings(db, session.data.userId, input, now));
  if (result.ok) refresh();
  return result;
}

export async function loadSampleAction() {
  const session = await requireSession();
  if (!session.ok) return session;
  if (session.data.mode !== "preview") {
    return { ok: false as const, error: "Sample contacts are only for local preview." };
  }
  const result = await mutateDatabase(session.data, (db, now) => loadSampleWorkspace(db, session.data.userId, now));
  if (result.ok) refresh();
  return result;
}
