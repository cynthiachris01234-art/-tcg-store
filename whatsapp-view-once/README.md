# High Heaven Distribution

Distribution workspace for High Heaven. A person sends each view-once video in the native WhatsApp Business app. This app keeps the contact list, the consent record, and an ordered queue. It does not send the video.

This folder is its own Next.js app. It is the distribution product. It is not the trading-card store that shares this git repository. The store's Vercel projects build the repository root and are not this app. Deploy distribution as its own Vercel project with root directory `whatsapp-view-once`.

## What a send is

1. The queue shows the person's name, number, and consent.
2. **Open WhatsApp chat** opens `https://wa.me/<their number>`. Nothing is attached and nothing is sent. The status becomes **Chat opened**. That status is not sent and not delivered.
3. On the phone, in WhatsApp Business, the operator attaches the video and turns on the native **View once** control, then sends it.
4. Back in this app, the operator checks the attestation and records the confirmation. The server stores that time. It is the operator's note. It is not a WhatsApp delivery receipt, read receipt, or verification.
5. The next person in the queue is shown. Failed rows stay failed. There is no automatic retry.

Pause, cancel, and emergency stop lock the queue. Opt-out is still recorded so that person is not queued again. Activity counts are a warning to follow WhatsApp's own limits. The app does not delay, stagger, hide, or retry sends to get around those limits.

## What this app does not do

- It does not call the WhatsApp Cloud API to send view-once videos. The Cloud API is not a substitute for the native View once control.
- It does not use WhatsApp Web, browser automation, QR session extraction, unofficial clients, or reverse-engineered APIs.
- It does not mark a send because a chat was opened.
- It does not claim delivery was verified.
- It does not upload the video. The preview stays in this browser (IndexedDB). The phone still needs the file.
- The business number `+237 682 774 178` is the default workspace setting for the handset the team sends from. It is not a secret and it is not a credential.

## Stack

Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth, Supabase Postgres with row-level security, Zod, and React Hook Form.

## Local setup

```bash
cd whatsapp-view-once
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are empty, email sign-in is unavailable. On a dev machine the app uses a simulated viewer so the pages render. That viewer is invented, and the published app never uses it. The published app opens only for the Cursor account that is signed in. Workspace data without Supabase is written to `data/preview-store.json` on this machine (gitignored). The dashboard can load fictional sample contacts into an empty workspace.

## Supabase

Create your own project in the Supabase dashboard. Do not commit real keys. Copy `.env.example` to `.env.local` and fill in:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` only if you later run a server-side maintenance script. Normal operator requests do not use it. Never prefix it with `NEXT_PUBLIC_` and never import `src/lib/supabase/admin.ts` from a Client Component.

In the Supabase SQL editor, run `supabase/migrations/20261201000000_init.sql`.

That migration creates `profiles`, `contacts`, `contact_groups`, `contact_group_members`, `consent_records`, `campaigns`, `campaign_recipients`, `activity_logs`, and `opt_outs`. Row-level security limits every table to `auth.uid()`. A new auth user gets a profile whose default calling code is `+237` and whose default business number is the workspace setting above.

In Authentication, enable email and password. If email confirmation is on, the sign-up screen says so.

There is no live Supabase project in this repo. The app will not invent one.

## Scripts

```bash
npm run dev
npm run typecheck
npm test
npm run lint
npm run build
npm start
```

## Deploy on Vercel

Create a new Vercel project for distribution. Do not use the existing card-store projects. Set **Root Directory** to `whatsapp-view-once`. Add the same env vars as `.env.local`. Do not mark the service-role key as exposed to the browser. Apply the SQL migration before inviting admins.

Once the public Supabase env vars are set, Cursor sign-in is not used and there is no shared preview workspace. Email sign-in is the only way in.

## Terms

Operator terms are at `/terms` in the app. They are dated 1 December 2026.

## Operator notes

- A contact is eligible only with a consent source and a consent date, and only if the number is not opted out.
- CSV and `.xlsx` import accepts `name`, `phone`, `consent_source`, `consent_date`, `notes`, and `group`. A template is at `public/templates/contacts-template.csv`.
- Numbers without a country code use the workspace calling code, Cameroon `+237` by default. Duplicates are dropped.
- The activity day boundary is Cameroon time (Africa/Douala, WAT).

## Tests

Unit tests cover phone normalization, consent eligibility, duplicate removal, the queue state machine (open chat is not a send, confirmation needs an attestation and a server timestamp, failed rows are not retried, emergency stop locks the queue), import, and a source check that client files do not reference the service-role key or unofficial WhatsApp libraries.
