import { NextRequest, NextResponse } from 'next/server';

const clip = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// POST /api/b2b — wholesale / business account applications. Sent straight to
// the store's Telegram and email (reply-to is the applicant).
export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (b.website) return NextResponse.json({ ok: true });   // honeypot: bots fill hidden fields

    const f = {
      business: clip(b.business, 120), name: clip(b.name, 100), email: clip(b.email, 200),
      phone: clip(b.phone, 40), country: clip(b.country, 60), type: clip(b.type, 60),
      budget: clip(b.budget, 40), stage: clip(b.stage, 60), message: clip(b.message, 3000),
      games: (Array.isArray(b.games) ? b.games : []).map((g: unknown) => clip(g, 40)).slice(0, 12),
    };
    if (!f.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) || !f.budget) {
      return NextResponse.json({ error: 'Please enter your name, a valid email and your budget.' }, { status: 400 });
    }

    const lines = [
      `🏢 B2B / WHOLESALE APPLICATION`,
      ``,
      `👤 ${f.name}${f.business ? ` — ${f.business}` : ''}`,
      `📧 ${f.email}`,
      f.phone ? `📱 ${f.phone}` : null,
      f.country ? `🌍 ${f.country}` : null,
      ``,
      `Business type: ${f.type || '—'}`,
      `Stage: ${f.stage || '—'}`,
      `Budget: ${f.budget}`,
      `Games: ${f.games.length ? f.games.join(', ') : '—'}`,
      f.message ? `` : null,
      f.message || null,
    ].filter(v => v !== null).join('\n');

    const jobs: Promise<unknown>[] = [];
    const tg = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
    if (tg && chat) {
      jobs.push(fetch(`https://api.telegram.org/bot${tg}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chat, text: lines, disable_web_page_preview: true }),
      }));
    }
    const rk = process.env.RESEND_API_KEY, admin = process.env.ADMIN_EMAIL;
    if (rk && admin) {
      jobs.push(fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${rk}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'Apex TCG <onboarding@resend.dev>',
          to: [admin],
          reply_to: f.email,
          subject: `B2B application: ${f.business || f.name} — budget ${f.budget}`,
          html: `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;font-size:14px;">${esc(lines)}</pre>`,
        }),
      }));
    }
    const results = await Promise.allSettled(jobs);
    const delivered = results.some(r => r.status === 'fulfilled' && (r.value as Response).ok);
    if (!delivered) {
      console.error('B2B form: no channel delivered', results);
      return NextResponse.json({ error: 'Could not send right now. Please WhatsApp us instead.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('B2B form error:', err?.message ?? err);
    return NextResponse.json({ error: 'Could not send right now. Please WhatsApp us instead.' }, { status: 500 });
  }
}
