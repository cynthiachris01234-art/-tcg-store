import { NextRequest, NextResponse } from 'next/server';
import { bachsCheckoutOn } from '@/lib/bachs';
import { fulfillBachsCheckout } from '@/lib/bachsOrder';

// POST /api/bachs/confirm — the success page asks Bachs whether this checkout
// was paid, then records the order. The browser cannot mark an order paid.
export async function POST(req: NextRequest) {
  try {
    if (!bachsCheckoutOn()) {
      return NextResponse.json({ paid: false, error: 'Bachs is not available.' }, { status: 503 });
    }
    const { checkoutId, order } = await req.json();
    if (typeof checkoutId !== 'string') {
      return NextResponse.json({ error: 'Missing payment' }, { status: 400 });
    }
    const result = await fulfillBachsCheckout(checkoutId, order);
    if (result.error && result.status === 'mismatch') {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Bachs confirm error:', err?.message ?? err);
    return NextResponse.json({
      error: 'Could not confirm your payment. If you were charged, contact us — your payment is safe.',
    }, { status: 500 });
  }
}
