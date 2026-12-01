"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { authSchema, type AuthValues } from "@/lib/schemas";
import { signInAction, signUpAction, startPreviewAction } from "@/server/actions";
import { Button } from "@/components/ui";

export function LoginForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const form = useForm<AuthValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setPending(true);
    setError(null);
    setNotice(null);
    const result = mode === "sign-in" ? await signInAction(values) : await signUpAction(values);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.data?.needsEmailConfirmation) {
      setNotice("Account created. Confirm the email in Supabase, then sign in.");
    }
  });

  return (
    <form className="card stack" style={{ padding: "1.4rem" }} onSubmit={onSubmit} noValidate>
      <div>
        <h2 style={{ fontFamily: "var(--font-fraunces), Georgia, serif", margin: "0 0 0.3rem" }}>
          {mode === "sign-in" ? "Sign in" : "Create admin"}
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Each admin only sees their own business data.
        </p>
      </div>
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" {...form.register("email")} />
        {form.formState.errors.email ? <small>{form.formState.errors.email.message}</small> : null}
      </label>
      <label className="field">
        <span>Password</span>
        <input type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} {...form.register("password")} />
        {form.formState.errors.password ? <small>{form.formState.errors.password.message}</small> : null}
      </label>
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="muted">{notice}</p> : null}
      <Button type="submit" disabled={pending || !supabaseConfigured}>
        {pending ? "Working…" : mode === "sign-in" ? "Sign in" : "Create account"}
      </Button>
      <button
        className="btn btn-ghost"
        type="button"
        onClick={() => setMode(mode === "sign-in" ? "sign-up" : "sign-in")}
      >
        {mode === "sign-in" ? "Need an account?" : "Already have an account?"}
      </button>
      {!supabaseConfigured ? (
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            Supabase URL and anon key are not set, so email sign-in cannot run. You can walk the workspace in local preview. Nothing is written to a database.
          </p>
          <Button type="button" variant="secondary" onClick={() => void startPreviewAction()}>
            Continue in local preview
          </Button>
        </div>
      ) : null}
    </form>
  );
}
