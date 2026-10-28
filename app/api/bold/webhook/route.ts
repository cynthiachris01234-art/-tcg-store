import { NextRequest, NextResponse } from 'next/server';
import { verifyBoldWebhook } from '@/lib/bold';
import { fulfillBoldOrder } from '@/lib/boldOrder';

// Bold notifies this URL when a sale is approved. The return page confirms
// the same sale; recording is safe to run twice.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyBoldWebhook(raw, req.headers.get('x-bold-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }
  let event: any = {};
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }

  const type = String(event?.type ?? '');
  if (type !== 'SALE_APPROVED') return NextResponse.json({ ok: true });

  const data = event?.data ?? {};
  const orderId = String(data?.metadata?.reference ?? data?.reference ?? data?.reference_id ?? '');
  if (!orderId.startsWith('APX-')) return NextResponse.json({ ok: true });

  try {
    await fulfillBoldOrder(orderId);
  } catch (err: any) {
    console.error('Bold webhook error:', err?.message ?? err);
    return NextResponse.json({ error: 'Could not record payment' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
