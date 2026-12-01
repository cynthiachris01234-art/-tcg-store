import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <main className="login" style={{ display: "block", padding: "2.5rem 1.25rem 4rem" }}>
      <article className="card stack" style={{ maxWidth: "46rem", margin: "0 auto", padding: "1.6rem" }}>
        <p className="muted" style={{ letterSpacing: "0.14em", textTransform: "uppercase", margin: 0 }}>
          High Heaven Distribution
        </p>
        <h2 style={{ fontFamily: "var(--font-fraunces), Georgia, serif", margin: 0 }}>Terms of use</h2>
        <p className="muted" style={{ margin: 0 }}>
          1 December 2026. These terms are for the people who operate this workspace. They do not replace WhatsApp’s terms or the law that applies to High Heaven.
        </p>

        <section className="stack">
          <h3 style={{ margin: 0 }}>The workspace</h3>
          <p style={{ margin: 0 }}>
            High Heaven Distribution keeps contacts, consent, and an ordered queue for view-once videos. A person sends each video in the WhatsApp Business app. This workspace does not send the video, does not log into WhatsApp, and does not speak for WhatsApp.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>Who may use it</h3>
          <p style={{ margin: 0 }}>
            Use it only for High Heaven distribution, and only with an account you are allowed to use. When Supabase is connected, email sign-in is required and each admin sees only their own business data. When it is not, the published app opens only for the signed-in Cursor account. Do not share a workspace with someone who should not see the contact list.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>Consent</h3>
          <p style={{ margin: 0 }}>
            Queue a person only after you have a consent source and a consent date, and only if they are not opted out. Record an opt-out when someone asks to stop. Do not import numbers you do not have permission to contact.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>How a send works</h3>
          <p style={{ margin: 0 }}>
            Open WhatsApp chat opens a wa.me link. That is not a send and not delivery. In the WhatsApp Business app, you attach the video, turn on native View once, and send it yourself. Come back and confirm only after you did that. The time stored here is your note. It is not a delivery receipt, a read receipt, or proof that WhatsApp delivered the video.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>What you must not do</h3>
          <p style={{ margin: 0 }}>
            Do not use the WhatsApp Cloud API, WhatsApp Web, browser automation, unofficial clients, or a reverse-engineered API to send view-once videos from this workspace. Do not mark a row sent because a chat was opened. Do not retry a failed send automatically. Do not delay, stagger, or hide activity to get around WhatsApp’s limits. Pause, cancel, or use emergency stop when the queue should stop.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>The business number</h3>
          <p style={{ margin: 0 }}>
            +237 682 774 178 is the default setting for the High Heaven handset the team sends from. It is not a password, an API key, or a credential.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>Contact data</h3>
          <p style={{ margin: 0 }}>
            Names, phone numbers, consent notes, and queue history are High Heaven’s responsibility. Keep them only for this distribution work, and remove or opt out a person when you no longer have a reason to hold them. The video file stays on the operator’s device. This workspace stores the file name for the queue, not the video itself.
          </p>
        </section>

        <section className="stack">
          <h3 style={{ margin: 0 }}>Changes</h3>
          <p style={{ margin: 0 }}>
            High Heaven may update these terms as the workspace changes. The date at the top is the current version. Continuing to use the workspace after an update means you use it under the new terms.
          </p>
        </section>

        <p style={{ margin: 0 }}>
          <Link href="/login">Back to sign in</Link>
        </p>
      </article>
    </main>
  );
}
