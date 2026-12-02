"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadSampleAction } from "@/server/actions";
import { Button } from "@/components/ui";

export function SampleButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div className="stack">
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          const result = await loadSampleAction();
          setPending(false);
          if (!result.ok) setError(result.error);
          else router.refresh();
        }}
      >
        Load fictional sample contacts
      </Button>
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
