import { NextRequest, NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { verifyBachsWebhook } from '@/lib/bachs';
import { fulfillBachsCheckout } from '@/lib/bachsOrder';

// Bachs posts checkout.completed and collection.succeeded here. The signature
// is checked before anything is recorded. Unsigned deliveries are refused.
export async function POST(req: NextRequest) {
  const secret = env('BACHS_WEBHOOK_SECRET');
  const raw = await req.text();
  if (!secret || !verifyBachsWebhook(raw, req.headers, secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  let event: any;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Bad payload' }, { status: 400 }); }

  const type = String(event?.type ?? '');
  if (type !== 'checkout.completed' && type !== 'collection.succeeded') {
    return NextResponse.json({ ok: true, ignored: type });
  }

  const checkoutId = event?.data?.checkout_id;
  if (typeof checkoutId !== 'string') return NextResponse.json({ ok: true, ignored: 'no checkout' });

  try {
    const result = await fulfillBachsCheckout(checkoutId);
    if (!result.paid && result.status !== 'pending' && result.status !== 'open') {
      console.error('Bachs webhook did not record', checkoutId, result.status);
    }
    return NextResponse.json({ ok: true, paid: !!result.paid });
  } catch (err: any) {
    console.error('Bachs webhook error:', err?.message ?? err);
    return NextResponse.json({ error: 'retry' }, { status: 500 });
  }
}
