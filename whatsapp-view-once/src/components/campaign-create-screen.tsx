"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { formatPhone } from "@/lib/phone";
import { campaignFormSchema, type CampaignFormValues } from "@/lib/schemas";
import type { AudiencePlan } from "@/lib/engine";
import { createCampaignAction, previewAudienceAction } from "@/server/actions";
import { saveCampaignVideo } from "@/lib/video-store";
import { Button } from "@/components/ui";

export function CampaignCreateScreen({
  groups,
  contacts,
}: {
  groups: Array<{ id: string; name: string; memberCount: number }>;
  contacts: Array<{ id: string; fullName: string; phoneE164: string; status: string }>;
}) {
  const router = useRouter();
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [contactIds, setContactIds] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [audience, setAudience] = useState<AudiencePlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const form = useForm<CampaignFormValues>({
    resolver: zodResolver(campaignFormSchema),
    defaultValues: {
      name: "",
      videoFilename: "",
      videoNote: "",
      groupIds: [],
      contactIds: [],
      acknowledged: false,
    },
  });

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function onVideo(next: File | undefined) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!next) {
      setFile(null);
      setPreviewUrl(null);
      form.setValue("videoFilename", "");
      return;
    }
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    form.setValue("videoFilename", next.name, { shouldValidate: true });
  }

  async function previewAudience() {
    setPending(true);
    setError(null);
    const result = await previewAudienceAction({ groupIds, contactIds });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAudience(result.data);
  }

  const onSubmit = form.handleSubmit(async (values) => {
    if (!values.acknowledged) {
      setError("Confirm that you will send each video yourself.");
      return;
    }
    if (!file) {
      setError("Choose a video so you can preview it in this browser. It is not uploaded.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await createCampaignAction(values);
    if (!result.ok) {
      setPending(false);
      setError(result.error);
      return;
    }
    try {
      await saveCampaignVideo(result.data.id, file);
    } catch {
      // The queue still works. The operator can pick the file again for a local preview.
    }
    router.push(`/campaigns/${result.data.id}`);
    router.refresh();
  });

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      <div className="page-title">
        <div>
          <h2>Create campaign</h2>
          <p className="muted">Preview the video locally, choose who is eligible, then confirm. The queue does not send anything.</p>
        </div>
      </div>
      <div className="split">
        <section className="card stack" style={{ padding: "1rem" }}>
          <label className="field">
            <span>Campaign name</span>
            <input {...form.register("name")} />
            {form.formState.errors.name ? <small>{form.formState.errors.name.message}</small> : null}
          </label>
          <label className="field">
            <span>Video for local preview</span>
            <input type="file" accept="video/*" onChange={(event) => onVideo(event.target.files?.[0])} />
            <small className="muted">Stays in this browser. WhatsApp on your phone needs the same file. This app does not upload or send it.</small>
            {form.formState.errors.videoFilename ? <small>{form.formState.errors.videoFilename.message}</small> : null}
          </label>
          {previewUrl ? <video className="video" src={previewUrl} controls /> : null}
          <label className="field">
            <span>Note to yourself</span>
            <textarea {...form.register("videoNote")} placeholder="Which cut to attach in WhatsApp Business" />
          </label>
          <fieldset>
            <legend>Groups</legend>
            <div className="stack">
              {groups.map((group) => (
                <label key={group.id} className="check">
                  <input
                    type="checkbox"
                    checked={groupIds.includes(group.id)}
                    onChange={(event) => {
                      const next = event.target.checked ? [...groupIds, group.id] : groupIds.filter((id) => id !== group.id);
                      setGroupIds(next);
                      form.setValue("groupIds", next);
                    }}
                  />
                  <span>
                    {group.name} <span className="muted">({group.memberCount})</span>
                  </span>
                </label>
              ))}
              {groups.length === 0 ? <p className="muted">No groups yet. You can still pick people one by one.</p> : null}
            </div>
          </fieldset>
          <fieldset>
            <legend>Individuals</legend>
            <div className="stack" style={{ maxHeight: "16rem", overflow: "auto" }}>
              {contacts.map((contact) => (
                <label key={contact.id} className="check">
                  <input
                    type="checkbox"
                    checked={contactIds.includes(contact.id)}
                    onChange={(event) => {
                      const next = event.target.checked
                        ? [...contactIds, contact.id]
                        : contactIds.filter((id) => id !== contact.id);
                      setContactIds(next);
                      form.setValue("contactIds", next);
                    }}
                  />
                  <span>
                    {contact.fullName} <span className="muted">{formatPhone(contact.phoneE164)} · {contact.status}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
        <section className="card stack" style={{ padding: "1rem" }}>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => void previewAudience()}>
            Preview audience
          </Button>
          {audience ? (
            <>
              <p>
                <strong>{audience.included.length}</strong> eligible, in order.{" "}
                <strong>{audience.excluded.length}</strong> excluded.
              </p>
              <ol>
                {audience.included.map((person) => (
                  <li key={person.contactId}>
                    {person.fullName} · {formatPhone(person.phoneE164)}
                  </li>
                ))}
              </ol>
              {audience.excluded.length > 0 ? (
                <ul className="muted">
                  {audience.excluded.map((person) => (
                    <li key={person.contactId}>
                      {person.fullName}: {person.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="muted">Preview the audience before you create the queue. Duplicates across groups are kept once.</p>
          )}
          <label className="check">
            <input type="checkbox" {...form.register("acknowledged")} />
            <span>I will send each view-once video myself in the WhatsApp Business app. This app will not send it.</span>
          </label>
          {error ? <p className="error">{error}</p> : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create ordered queue"}
          </Button>
        </section>
      </div>
    </form>
  );
}
