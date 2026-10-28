import { NextRequest, NextResponse } from 'next/server';
import { fulfillBoldOrder } from '@/lib/boldOrder';
import { boldCheckoutOn } from '@/lib/bold';

export async function POST(req: NextRequest) {
  try {
    if (!boldCheckoutOn()) {
      return NextResponse.json({ error: 'Bold is not available right now.' }, { status: 503 });
    }
    const body = await req.json();
    const orderId = String(body?.orderId ?? body?.order?.id ?? '');
    const result = await fulfillBoldOrder(orderId, body?.order);
    if (result.error && result.status === 'mismatch') {
      return NextResponse.json(result, { status: 409 });
    }
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Bold confirm error:', err?.message ?? err);
    return NextResponse.json({ paid: false, error: 'Could not confirm this payment.' }, { status: 502 });
  }
}
