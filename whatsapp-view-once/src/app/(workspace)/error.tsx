"use client";

import { Button } from "@/components/ui";

export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card stack" style={{ padding: "1.25rem" }}>
      <h2 style={{ margin: 0 }}>The workspace could not load</h2>
      <p className="muted">{error.message || "Try again. If Supabase is misconfigured, check the env vars and the SQL migration."}</p>
      <div>
        <Button type="button" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
