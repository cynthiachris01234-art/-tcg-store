"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { SEND_INSTRUCTIONS } from "@/lib/constants";
import { formatWhen } from "@/lib/dates";
import { CAMPAIGN_LABEL, RECIPIENT_LABEL } from "@/lib/labels";
import { formatPhone } from "@/lib/phone";
import type { QueueRow } from "@/lib/selectors";
import type { Campaign } from "@/lib/types";
import { loadCampaignVideo } from "@/lib/video-store";
import {
  confirmSentAction,
  markFailedAction,
  markRepliedAction,
  openChatAction,
  optOutContactAction,
  setCampaignStatusAction,
  skipRecipientAction,
} from "@/server/actions";
import { Button, StatusPill } from "@/components/ui";

const confirmSchema = z.object({
  attestation: z.boolean().refine((value) => value, {
    message: "Confirm only after you sent the view-once video yourself.",
  }),
});

function ConfirmSend({
  pending,
  locked,
  onConfirm,
}: {
  pending: boolean;
  locked: boolean;
  onConfirm: (attestation: true) => Promise<void>;
}) {
  const [checked, setChecked] = useState(false);
  const form = useForm<{ attestation: boolean }>({
    resolver: zodResolver(confirmSchema),
    defaultValues: { attestation: false },
  });

  return (
    <form
      className="stack"
      onSubmit={form.handleSubmit(async (values) => {
        if (values.attestation) await onConfirm(true);
      })}
    >
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          disabled={locked}
          onChange={(event) => {
            setChecked(event.target.checked);
            form.setValue("attestation", event.target.checked, { shouldValidate: true });
          }}
        />
        <span>I personally attached the video in the WhatsApp Business app and sent it with native View once.</span>
      </label>
      {form.formState.errors.attestation ? <small className="error">{form.formState.errors.attestation.message}</small> : null}
      <Button type="submit" disabled={pending || locked || !checked}>
        Record my confirmation
      </Button>
      <p className="help">Saves the server time you confirmed. It is not a delivery receipt, read receipt, or WhatsApp verification.</p>
    </form>
  );
}

export function QueueScreen({
  campaign,
  rows,
  chatsOpenedLastHour,
  manualConfirmsLastHour,
  warning,
}: {
  campaign: Campaign;
  rows: QueueRow[];
  chatsOpenedLastHour: number;
  manualConfirmsLastHour: number;
  warning: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [stopArmed, setStopArmed] = useState(false);
  const [failureNote, setFailureNote] = useState("");
  const [skipReason, setSkipReason] = useState("");
  const [optReason, setOptReason] = useState("");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState(campaign.videoFilename);
  const current = rows.find((row) => row.recipient.status === "pending" || row.recipient.status === "chat_opened") ?? null;
  const confirmed = rows.filter((row) => row.recipient.manuallyConfirmedAt).length;
  const locked = campaign.status !== "active";

  useEffect(() => {
    let url: string | null = null;
    void loadCampaignVideo(campaign.id)
      .then((video) => {
        if (!video) return;
        url = video.url;
        setVideoUrl(video.url);
        setVideoName(video.name);
      })
      .catch(() => undefined);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [campaign.id]);

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setPending(true);
    setError(null);
    const result = await action();
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "That action was rejected.");
      return;
    }
    router.refresh();
  }

  async function openChat() {
    if (!current) return;
    setPending(true);
    setError(null);
    const result = await openChatAction(current.recipient.id);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    window.open(result.data.url, "_blank", "noopener,noreferrer");
    router.refresh();
  }

  async function replaceVideo(file: File | undefined) {
    if (!file) return;
    const { saveCampaignVideo } = await import("@/lib/video-store");
    await saveCampaignVideo(campaign.id, file);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
    setVideoName(file.name);
  }

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>{campaign.name}</h2>
          <p className="muted">
            <StatusPill status={campaign.status} label={CAMPAIGN_LABEL[campaign.status]} />{" "}
            {confirmed} manually confirmed of {rows.length}. Confirmation is not delivery.
          </p>
        </div>
        <div className="row">
          {campaign.status === "active" ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => void run(() => setCampaignStatusAction(campaign.id, "paused"))}>
              Pause
            </Button>
          ) : null}
          {campaign.status === "paused" ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => void run(() => setCampaignStatusAction(campaign.id, "active"))}>
              Resume
            </Button>
          ) : null}
          {campaign.status === "active" || campaign.status === "paused" ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => void run(() => setCampaignStatusAction(campaign.id, "cancelled"))}>
              Cancel
            </Button>
          ) : null}
          {campaign.status === "active" || campaign.status === "paused" ? (
            stopArmed ? (
              <Button type="button" variant="danger" disabled={pending} onClick={() => void run(() => setCampaignStatusAction(campaign.id, "stopped"))}>
                Stop the queue now
              </Button>
            ) : (
              <Button type="button" variant="danger" onClick={() => setStopArmed(true)}>
                Emergency stop
              </Button>
            )
          ) : null}
        </div>
      </div>
      <div className="progress" aria-hidden>
        <span style={{ width: `${rows.length === 0 ? 0 : (confirmed / rows.length) * 100}%` }} />
      </div>
      <p className="muted">
        Chats opened in the last hour: {chatsOpenedLastHour}. Manual confirms in the last hour: {manualConfirmsLastHour}. Cameroon time (WAT). This monitor does not slow, retry, or hide activity.
      </p>
      {warning ? <div className="banner banner-warn">{warning}</div> : null}
      {campaign.status === "stopped" ? (
        <div className="banner banner-danger">Emergency stop is on. The queue is locked and nothing here will be marked sent.</div>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      <div className="queue-layout">
        <aside className="card stack" style={{ padding: "1rem" }}>
          <h3 style={{ margin: 0 }}>Local video</h3>
          {videoUrl ? <video className="video" src={videoUrl} controls /> : <p className="muted">The file is not on this browser yet. Pick it again to preview. It is still not uploaded.</p>}
          <p className="muted">{videoName}</p>
          {campaign.videoNote ? <p>{campaign.videoNote}</p> : null}
          <label className="field">
            <span>Preview a local file</span>
            <input type="file" accept="video/*" onChange={(event) => void replaceVideo(event.target.files?.[0])} />
          </label>
        </aside>
        <section className="card stack" style={{ padding: "1.1rem" }}>
          {current ? (
            <>
              <p className="muted" style={{ margin: 0 }}>
                {current.recipient.position} of {rows.length}
              </p>
              <h3 style={{ margin: 0, fontFamily: "var(--font-fraunces), Georgia, serif", fontSize: "2rem" }}>{current.contact.fullName}</h3>
              <p style={{ margin: 0 }}>{formatPhone(current.contact.phoneE164)}</p>
              <p className="muted">
                {current.consentSource ? `Consent: ${current.consentSource} on ${current.consentDay}` : current.reason}
              </p>
              <StatusPill status={current.recipient.status} label={RECIPIENT_LABEL[current.recipient.status]} />
              {current.recipient.status === "chat_opened" ? (
                <p className="muted">Chat opened {formatWhen(current.recipient.chatOpenedAt)}. This is not sent and not delivered.</p>
              ) : null}
              <ol>
                {SEND_INSTRUCTIONS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <div className="row">
                <Button type="button" disabled={pending || locked} onClick={() => void openChat()}>
                  Open WhatsApp chat
                </Button>
              </div>
              <ConfirmSend
                key={current.recipient.id}
                pending={pending}
                locked={locked || current.recipient.status !== "chat_opened"}
                onConfirm={async (attestation) => {
                  await run(() => confirmSentAction({ recipientId: current.recipient.id, attestation }));
                }}
              />
              <div className="row">
                <Button type="button" variant="secondary" disabled={pending || locked || current.recipient.status === "pending"} onClick={() => void run(() => markRepliedAction(current.recipient.id))}>
                  Record a reply
                </Button>
              </div>
              <label className="field">
                <span>Failure note. Failed items are not retried.</span>
                <textarea value={failureNote} onChange={(event) => setFailureNote(event.target.value)} />
              </label>
              <Button type="button" variant="secondary" disabled={pending || locked} onClick={() => void run(() => markFailedAction({ recipientId: current.recipient.id, note: failureNote }))}>
                Mark failed
              </Button>
              <label className="field">
                <span>Skip reason</span>
                <input value={skipReason} onChange={(event) => setSkipReason(event.target.value)} />
              </label>
              <div className="row">
                <Button type="button" variant="secondary" disabled={pending || locked} onClick={() => void run(() => skipRecipientAction({ recipientId: current.recipient.id, note: skipReason }))}>
                  Skip
                </Button>
                <Button type="button" variant="danger" disabled={pending} onClick={() => void run(() => optOutContactAction(current.contact.id, optReason))}>
                  Opt out
                </Button>
              </div>
              <label className="field">
                <span>Opt-out reason</span>
                <input value={optReason} onChange={(event) => setOptReason(event.target.value)} />
              </label>
            </>
          ) : (
            <div>
              <h3 style={{ marginTop: 0 }}>No one left in the open queue</h3>
              <p className="muted">People already confirmed, skipped, failed, or opted out stay in the list below. Failed rows are not retried.</p>
            </div>
          )}
        </section>
      </div>
      <section className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Number</th>
              <th>Consent</th>
              <th>Status</th>
              <th>Times</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.recipient.id}>
                <td>{row.recipient.position}</td>
                <td>{row.contact.fullName}</td>
                <td>{formatPhone(row.contact.phoneE164)}</td>
                <td>{row.consentSource ? `${row.consentSource} · ${row.consentDay}` : "None"}</td>
                <td>
                  <StatusPill status={row.recipient.status} label={RECIPIENT_LABEL[row.recipient.status]} />
                  {row.recipient.status === "chat_opened" ? <div className="muted">Not sent</div> : null}
                  {row.recipient.failureNote ? <div className="muted">{row.recipient.failureNote}</div> : null}
                </td>
                <td className="muted">
                  {row.recipient.chatOpenedAt ? <div>Chat {formatWhen(row.recipient.chatOpenedAt)}</div> : null}
                  {row.recipient.manuallyConfirmedAt ? <div>Confirmed {formatWhen(row.recipient.manuallyConfirmedAt)}</div> : null}
                  {row.recipient.repliedAt ? <div>Reply {formatWhen(row.recipient.repliedAt)}</div> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
