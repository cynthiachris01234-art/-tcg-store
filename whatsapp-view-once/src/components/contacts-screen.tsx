"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { formatPhone } from "@/lib/phone";
import { CONTACT_LABEL } from "@/lib/labels";
import { contactFormSchema, type ContactFormValues } from "@/lib/schemas";
import type { ContactView } from "@/lib/selectors";
import type { ContactStatus } from "@/lib/types";
import { createContactAction, deleteContactAction, optOutContactAction, updateContactAction } from "@/server/actions";
import { Button, StatusPill } from "@/components/ui";

const empty: ContactFormValues = { fullName: "", phone: "", notes: "", consentSource: "", consentDate: "" };

export function ContactsScreen({ rows }: { rows: ContactView[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | ContactStatus>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: empty,
  });

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rank = (value: ContactStatus) => (value === "eligible" ? 0 : value === "ineligible" ? 1 : 2);
    return rows
      .filter((row) => {
        if (status !== "all" && row.status !== status) return false;
        if (!needle) return true;
        return (
          row.contact.fullName.toLowerCase().includes(needle) ||
          row.contact.phoneE164.includes(needle) ||
          row.groupNames.some((name) => name.toLowerCase().includes(needle))
        );
      })
      .sort((a, b) => {
        const order = rank(a.status) - rank(b.status);
        if (order !== 0) return order;
        return a.contact.fullName.localeCompare(b.contact.fullName);
      });
  }, [query, rows, status]);

  function edit(row: ContactView) {
    setEditing(row.contact.id);
    setError(null);
    form.reset({
      fullName: row.contact.fullName,
      phone: row.contact.phoneE164,
      notes: row.contact.notes,
      consentSource: "",
      consentDate: "",
    });
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setPending(true);
    setError(null);
    const result = editing ? await updateContactAction(editing, values) : await createContactAction(values);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(null);
    form.reset(empty);
    router.refresh();
  });

  async function remove(id: string) {
    if (!window.confirm("Delete this contact? Campaign history cannot be deleted.")) return;
    setPending(true);
    const result = await deleteContactAction(id);
    setPending(false);
    if (!result.ok) setError(result.error);
    else router.refresh();
  }

  async function optOut(id: string) {
    setPending(true);
    const result = await optOutContactAction(id, reason);
    setPending(false);
    if (!result.ok) setError(result.error);
    else {
      setReason("");
      router.refresh();
    }
  }

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Contacts</h2>
          <p className="muted">Eligible people have a consent source and date, and they are not opted out.</p>
        </div>
      </div>
      <div className="split">
        <section className="card" style={{ padding: "0.4rem 0.6rem 0.8rem" }}>
          <div className="row" style={{ padding: "0.7rem" }}>
            <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, number, or group" aria-label="Search contacts" />
            <select className="search" style={{ maxWidth: "12rem" }} value={status} onChange={(event) => setStatus(event.target.value as "all" | ContactStatus)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              <option value="eligible">Eligible</option>
              <option value="ineligible">Needs consent</option>
              <option value="opted_out">Opted out</option>
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Number</th>
                  <th>Consent</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.contact.id}>
                    <td>
                      <strong>{row.contact.fullName}</strong>
                      <div className="muted">{row.groupNames.join(", ") || "No group"}</div>
                    </td>
                    <td>{formatPhone(row.contact.phoneE164)}</td>
                    <td>
                      {row.consentSource ? (
                        <>
                          {row.consentSource}
                          <div className="muted">{row.consentDay}</div>
                        </>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td>
                      <StatusPill status={row.status} label={CONTACT_LABEL[row.status]} />
                    </td>
                    <td>
                      <div className="row">
                        <button className="btn btn-ghost" type="button" onClick={() => edit(row)}>
                          Edit
                        </button>
                        <button className="btn btn-ghost" type="button" onClick={() => void optOut(row.contact.id)} disabled={pending || row.status === "opted_out"}>
                          Opt out
                        </button>
                        <button className="btn btn-ghost" type="button" onClick={() => void remove(row.contact.id)} disabled={pending}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 ? <p className="muted" style={{ padding: "0.8rem" }}>No contacts match.</p> : null}
        </section>
        <form className="card stack" style={{ padding: "1rem" }} onSubmit={onSubmit} noValidate>
          <h3 style={{ margin: 0 }}>{editing ? "Edit contact" : "Add contact"}</h3>
          <label className="field">
            <span>Name</span>
            <input {...form.register("fullName")} />
            {form.formState.errors.fullName ? <small>{form.formState.errors.fullName.message}</small> : null}
          </label>
          <label className="field">
            <span>Phone</span>
            <input {...form.register("phone")} placeholder="682 000 000 or +33…" />
            <small className="muted">Without a country code, Cameroon +237 is used.</small>
            {form.formState.errors.phone ? <small>{form.formState.errors.phone.message}</small> : null}
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea {...form.register("notes")} />
          </label>
          <label className="field">
            <span>Consent source</span>
            <input {...form.register("consentSource")} placeholder="In-store signup, website form…" />
          </label>
          <label className="field">
            <span>Consent date</span>
            <input type="date" {...form.register("consentDate")} />
            <small className="muted">Both fields are required before someone can be queued. Leave both empty to save them as ineligible.</small>
          </label>
          <label className="field">
            <span>Opt-out reason for the buttons in the list</span>
            <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Asked to stop" />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <div className="row">
            <Button type="submit" disabled={pending}>{editing ? "Save" : "Add contact"}</Button>
            {editing ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  form.reset(empty);
                }}
              >
                Cancel edit
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
