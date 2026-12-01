import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { COMPLIANCE_SUMMARY } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="login">
      <section className="login-story">
        <div>
          <p className="muted" style={{ letterSpacing: "0.14em", textTransform: "uppercase", margin: 0 }}>
            High Heaven
          </p>
          <h2>Distribution, sent by a person.</h2>
          <p style={{ maxWidth: "38rem", fontSize: "1.05rem" }}>{COMPLIANCE_SUMMARY}</p>
        </div>
        <ol className="muted" style={{ maxWidth: "36rem", lineHeight: 1.6 }}>
          <li>Queue people who already gave consent, with a source and a date.</li>
          <li>Open their WhatsApp chat. That step does not send the video.</li>
          <li>In the WhatsApp Business app, attach the video and use native View once.</li>
          <li>Come back and record the time you confirmed. Delivery is not verified.</li>
        </ol>
      </section>
      <section className="login-panel stack">
        <LoginForm supabaseConfigured={isSupabaseConfigured()} />
        <p className="muted" style={{ margin: 0 }}>
          <Link href="/terms">Terms of use</Link>
        </p>
      </section>
    </main>
  );
}
