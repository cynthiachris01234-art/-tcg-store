import { NextRequest, NextResponse } from 'next/server';
import { MOCK_PRODUCTS } from '@/lib/mock-data';
import { isComingSoon, formatDate } from '@/lib/utils';
import { rebuildOrderPricing } from '@/lib/orderRecord';
import { verifyComebackToken } from '@/lib/comeback';
import { boldCheckoutOn, boldDollars, boldIdentity, boldIntegrity } from '@/lib/bold';
import { savePendingCheckout } from '@/lib/pendingCheckout';

function generateOrderId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = 'APX-';
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

function publicOrigin(req: NextRequest): string {
  const origin = new URL(req.url).origin;
  if (/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(origin)) return 'https://apextcg.shop';
  return origin;
}

export async function GET() {
  return NextResponse.json({ configured: boldCheckoutOn() });
}

// POST — price the cart and hand the browser a signed Bold checkout.
// The secret stays here. The identity key is what Bold's button expects.
export async function POST(req: NextRequest) {
  try {
    if (!boldCheckoutOn()) {
      return NextResponse.json({ error: 'Bold is not available right now.' }, { status: 503 });
    }
    const body = await req.json();
    const cartItems: { product: { id: string }; quantity: number }[] = body?.cart?.items ?? [];
    if (!cartItems.length) return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });

    const unreleased = cartItems
      .map(i => MOCK_PRODUCTS.find(p => p.id === i.product.id))
      .filter((p): p is NonNullable<typeof p> => !!p && isComingSoon(p));
    if (unreleased.length) {
      const list = unreleased.map(p => `${p.set_name} (available ${formatDate(p.release_date)})`).join(', ');
      return NextResponse.json({ error: `Not released yet — please remove from your cart: ${list}` }, { status: 400 });
    }

    const items = cartItems.map(i => ({ productId: i.product.id, quantity: Math.max(1, Math.floor(i.quantity || 1)) }));
    const freeShipping = verifyComebackToken(body.comeback);
    const country = String(body.country ?? body.customer?.country ?? 'US').slice(0, 8);
    const priced = rebuildOrderPricing(items, country, { freeShipping });
    if (priced.minimumError) return NextResponse.json({ error: priced.minimumError }, { status: 400 });
    if (priced.total <= 0) return NextResponse.json({ error: 'Invalid order total' }, { status: 400 });

    const amount = boldDollars(priced.total);
    if (!amount) return NextResponse.json({ error: 'Invalid order total' }, { status: 400 });

    const orderId = generateOrderId();
    const origin = publicOrigin(req);
    const c = body.customer ?? {};
    const name = String(c.name ?? '').trim();
    const email = String(c.email ?? '').trim();
    const phone = String(c.phone ?? '').replace(/[^\d+]/g, '');
    const currency = 'USD';

    await savePendingCheckout({
      orderId,
      method: 'bold',
      country,
      customer: c,
      items: priced.items,
      subtotal: priced.subtotal,
      discount: priced.discount,
      shipping: priced.shipping,
      total: priced.total,
    });

    const customerData = JSON.stringify({
      ...(email ? { email } : {}),
      ...(name ? { fullName: name.slice(0, 80) } : {}),
      ...(phone ? { phone: phone.slice(0, 20) } : {}),
    });
    const addressCountry = /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : '';
    const billingAddress = JSON.stringify({
      ...(c.line1 ? { address: String(c.line1).slice(0, 80) } : {}),
      ...(c.city ? { city: String(c.city).slice(0, 40) } : {}),
      ...(c.postal_code ? { zipCode: String(c.postal_code).slice(0, 12) } : {}),
      ...(c.state ? { state: String(c.state).slice(0, 40) } : {}),
      ...(addressCountry ? { country: addressCountry } : {}),
    });

    return NextResponse.json({
      orderId,
      currency,
      amount,
      totalUsd: priced.total,
      apiKey: boldIdentity(),
      integritySignature: boldIntegrity(orderId, amount, currency),
      description: 'Apex TCG sealed cards',
      redirectionUrl: `${origin}/checkout/bold/${orderId}`,
      originUrl: `${origin}/checkout`,
      ...(customerData !== '{}' ? { customerData } : {}),
      ...(billingAddress !== '{}' ? { billingAddress } : {}),
    });
  } catch (err: any) {
    const detail = String(err?.message ?? '');
    console.error('Bold checkout error:', detail || err);
    const safe = detail && detail.length < 300 && !/secret|identity|api[_ ]?key/i.test(detail)
      ? detail
      : 'Could not start Bold checkout. Please try again.';
    return NextResponse.json({ error: safe }, { status: 502 });
  }
}
