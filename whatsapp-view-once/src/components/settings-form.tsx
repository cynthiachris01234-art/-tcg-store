"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { formatPhone } from "@/lib/phone";
import { settingsFormSchema, type SettingsFormValues } from "@/lib/schemas";
import type { Profile } from "@/lib/types";
import { updateSettingsAction } from "@/server/actions";
import { Button } from "@/components/ui";

export function SettingsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
      businessName: profile.businessName,
      displayName: profile.displayName,
      defaultCountryCode: profile.defaultCountryCode,
      businessWhatsapp: profile.businessWhatsapp,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    setSaved(false);
    const result = await updateSettingsAction(values);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(true);
    router.refresh();
  });

  return (
    <form className="card stack" style={{ padding: "1rem", maxWidth: "40rem" }} onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Business name</span>
        <input {...form.register("businessName")} />
        {form.formState.errors.businessName ? <small>{form.formState.errors.businessName.message}</small> : null}
      </label>
      <label className="field">
        <span>Your name</span>
        <input {...form.register("displayName")} />
        {form.formState.errors.displayName ? <small>{form.formState.errors.displayName.message}</small> : null}
      </label>
      <label className="field">
        <span>Default calling code</span>
        <input {...form.register("defaultCountryCode")} />
        <small className="muted">New numbers without a country code use this. Cameroon is +237.</small>
        {form.formState.errors.defaultCountryCode ? <small>{form.formState.errors.defaultCountryCode.message}</small> : null}
      </label>
      <label className="field">
        <span>WhatsApp Business number</span>
        <input {...form.register("businessWhatsapp")} />
        <small className="muted">
          Currently {formatPhone(profile.businessWhatsapp)}. This is the handset your team sends from. It is not a token, and this app never logs into WhatsApp.
        </small>
        {form.formState.errors.businessWhatsapp ? <small>{form.formState.errors.businessWhatsapp.message}</small> : null}
      </label>
      {error ? <p className="error">{error}</p> : null}
      {saved ? <p>Saved.</p> : null}
      <div>
        <Button type="submit">Save settings</Button>
      </div>
    </form>
  );
}
