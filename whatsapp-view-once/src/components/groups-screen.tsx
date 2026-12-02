"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { formatPhone } from "@/lib/phone";
import { groupFormSchema, type GroupFormValues } from "@/lib/schemas";
import type { Contact } from "@/lib/types";
import { createGroupAction, deleteGroupAction, setGroupMembersAction } from "@/server/actions";
import { Button } from "@/components/ui";

export function GroupsScreen({
  groups,
  contacts,
  membership,
}: {
  groups: Array<{ id: string; name: string; description: string; memberCount: number }>;
  contacts: Contact[];
  membership: Record<string, string[]>;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(groups[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>(membership[groups[0]?.id ?? ""] ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: { name: "", description: "" },
  });

  function choose(id: string) {
    setSelected(id);
    setPicked(membership[id] ?? []);
  }

  const onCreate = form.handleSubmit(async (values) => {
    setPending(true);
    setError(null);
    const result = await createGroupAction(values);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    form.reset({ name: "", description: "" });
    router.refresh();
  });

  async function saveMembers() {
    if (!selected) return;
    setPending(true);
    const result = await setGroupMembersAction(selected, picked);
    setPending(false);
    if (!result.ok) setError(result.error);
    else router.refresh();
  }

  async function removeGroup() {
    if (!selected || !window.confirm("Delete this group? Contacts stay in the workspace.")) return;
    setPending(true);
    const result = await deleteGroupAction(selected);
    setPending(false);
    if (!result.ok) setError(result.error);
    else router.refresh();
  }

  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h2>Groups</h2>
          <p className="muted">Groups are audience lists. Only eligible members enter a campaign queue.</p>
        </div>
      </div>
      <div className="split">
        <section className="card" style={{ padding: "0.6rem" }}>
          {groups.length === 0 ? <p className="muted">No groups yet.</p> : null}
          <div className="stack">
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: "space-between" }}
                onClick={() => choose(group.id)}
              >
                <span>{group.name}</span>
                <span className="muted">{group.memberCount}</span>
              </button>
            ))}
          </div>
          {selected ? (
            <div className="stack" style={{ marginTop: "1rem" }}>
              <h3 style={{ margin: 0 }}>Members</h3>
              {contacts.map((contact) => (
                <label key={contact.id} className="check">
                  <input
                    type="checkbox"
                    checked={picked.includes(contact.id)}
                    onChange={(event) =>
                      setPicked((current) =>
                        event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id),
                      )
                    }
                  />
                  <span>
                    {contact.fullName}
                    <span className="muted"> · {formatPhone(contact.phoneE164)}</span>
                  </span>
                </label>
              ))}
              <div className="row">
                <Button type="button" disabled={pending} onClick={() => void saveMembers()}>
                  Save members
                </Button>
                <Button type="button" variant="danger" disabled={pending} onClick={() => void removeGroup()}>
                  Delete group
                </Button>
              </div>
            </div>
          ) : null}
        </section>
        <form className="card stack" style={{ padding: "1rem" }} onSubmit={onCreate} noValidate>
          <h3 style={{ margin: 0 }}>New group</h3>
          <label className="field">
            <span>Name</span>
            <input {...form.register("name")} />
            {form.formState.errors.name ? <small>{form.formState.errors.name.message}</small> : null}
          </label>
          <label className="field">
            <span>Description</span>
            <textarea {...form.register("description")} />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <Button type="submit" disabled={pending}>Create group</Button>
        </form>
      </div>
    </div>
  );
}
