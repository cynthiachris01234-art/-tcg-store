import type { CampaignStatus, RecipientStatus } from "@/lib/types";

export type RecipientAction =
  | { type: "open_chat" }
  | { type: "confirm_sent"; attestation: boolean }
  | { type: "mark_replied" }
  | { type: "mark_failed"; note: string }
  | { type: "skip"; reason: string }
  | { type: "opt_out" };

export function campaignAllowsQueueWork(status: CampaignStatus): string | null {
  if (status === "active") return null;
  if (status === "paused") return "Campaign is paused. Resume it before opening another chat.";
  if (status === "stopped") return "Campaign was emergency-stopped. The queue is locked.";
  if (status === "cancelled") return "Campaign is cancelled. The queue is locked.";
  if (status === "completed") return "Campaign is already complete.";
  return "Start the campaign before working the queue.";
}

export function transitionRecipient(
  current: RecipientStatus,
  action: RecipientAction,
  campaignStatus: CampaignStatus,
): { ok: true; status: RecipientStatus } | { ok: false; error: string } {
  if (current === "failed") {
    return {
      ok: false,
      error: "Failed sends stay failed. This app does not retry them.",
    };
  }

  if (action.type === "opt_out") {
    if (current === "opted_out") {
      return { ok: false, error: "This recipient is already opted out." };
    }
    return { ok: true, status: "opted_out" };
  }

  const blocked = campaignAllowsQueueWork(campaignStatus);
  if (blocked) return { ok: false, error: blocked };

  switch (action.type) {
    case "open_chat":
      if (current !== "pending" && current !== "chat_opened") {
        return { ok: false, error: "Open WhatsApp is only for people still in the queue." };
      }
      return { ok: true, status: "chat_opened" };
    case "confirm_sent":
      if (!action.attestation) {
        return {
          ok: false,
          error: "Confirmation requires you to attest that you sent the view-once video yourself.",
        };
      }
      if (current !== "chat_opened") {
        return {
          ok: false,
          error:
            "Open the WhatsApp chat, send the view-once video in the Business app, then confirm. Opening a chat never marks it sent.",
        };
      }
      return { ok: true, status: "manually_confirmed_sent" };
    case "mark_replied":
      if (current !== "chat_opened" && current !== "manually_confirmed_sent") {
        return {
          ok: false,
          error: "Record a reply after the chat has been opened. A reply is not proof of delivery.",
        };
      }
      return { ok: true, status: "replied" };
    case "mark_failed":
      if (current !== "pending" && current !== "chat_opened") {
        return { ok: false, error: "Only someone still in the queue can be marked failed." };
      }
      if (!action.note.trim()) {
        return { ok: false, error: "Add a note. Failed items are not retried." };
      }
      return { ok: true, status: "failed" };
    case "skip":
      if (current !== "pending" && current !== "chat_opened") {
        return { ok: false, error: "Only someone still in the queue can be skipped." };
      }
      return { ok: true, status: "skipped" };
  }
}

export function transitionCampaign(
  current: CampaignStatus,
  next: "paused" | "active" | "cancelled" | "stopped",
): { ok: true } | { ok: false; error: string } {
  if (current === "stopped") return { ok: false, error: "An emergency stop cannot be resumed." };
  if (current === "cancelled") return { ok: false, error: "A cancelled campaign stays cancelled." };
  if (current === "completed") return { ok: false, error: "A completed campaign stays completed." };

  if (next === "active" && current !== "paused" && current !== "draft") {
    return { ok: false, error: "Only a paused campaign can be resumed." };
  }
  if (next === "paused" && current !== "active") {
    return { ok: false, error: "Only an active campaign can be paused." };
  }
  if ((next === "stopped" || next === "cancelled") && current !== "active" && current !== "paused" && current !== "draft") {
    return { ok: false, error: "This campaign can no longer be stopped." };
  }
  return { ok: true };
}
