// Confirm a Bachs checkout against the API, then record the order once.
import { bachsApi } from '@/lib/bachs';
import { recordOrder, rebuildOrderPricing } from '@/lib/orderRecord';
import { forgetPendingCheckout } from '@/lib/pendingCheckout';

function itemsFromMetadata(meta: Record<string, string> | undefined) {
  return String(meta?.items ?? '')
    .split(',')
    .map(pair => {
      const i = pair.lastIndexOf(':');
      if (i <= 0) return null;
      return { productId: pair.slice(0, i), quantity: Math.max(1, Number(pair.slice(i + 1)) || 1) };
    })
    .filter((x): x is { productId: string; quantity: number } => !!x?.productId);
}

/**
 * Read the checkout from Bachs and, if the money was taken for the right
 * amount, save the order as paid. Safe to call from the success page and
 * from a webhook: the order id is unique, so the second call is a no-op.
 */
export async function fulfillBachsCheckout(checkoutId: string, fallback?: any) {
  if (!/^chk_[A-Za-z0-9]+$/.test(checkoutId)) {
    return { paid: false, status: 'invalid', error: 'Missing payment' };
  }
  const session = await bachsApi(`/v1/checkout-sessions/${checkoutId}`);
  const orderId = String(session.reference || session.metadata?.order_id || '');
  if (!orderId.startsWith('APX-')) return { paid: false, status: 'invalid', error: 'Unknown order' };
  if (fallback?.id && fallback.id !== orderId) {
    return { paid: false, status: 'invalid', error: 'Payment does not match this order' };
  }

  const chargeStatus = String(session.charge?.status ?? '').toLowerCase();
  const paymentStatus = String(session.payment_status ?? '').toLowerCase();
  const paid = paymentStatus === 'succeeded' || chargeStatus === 'succeeded';
  if (!paid) return { paid: false, status: paymentStatus || session.status || 'pending', orderId };

  const meta = session.metadata ?? {};
  const items = itemsFromMetadata(meta);
  const useItems = items.length ? items : (fallback?.items ?? []);
  if (!useItems.length) return { paid: false, status: 'invalid', error: 'This payment has no items' };

  const country = String(meta.country || fallback?.customer?.country || 'US');
  const freeShipping = meta.free_shipping === '1';
  const expected = rebuildOrderPricing(useItems, country, { freeShipping }).total;
  const amount = Number(session.amount);
  const currency = String(session.currency || 'USD');
  if (currency !== 'USD' || !(amount + 0.02 >= expected)) {
    console.error(`Bachs amount mismatch for ${orderId}: paid ${session.amount} ${currency}, expected ${expected} USD`);
    return { paid: false, status: 'mismatch', error: 'Payment amount does not match this order. Please contact us.' };
  }

  const details = session.customer_details || session.customer || {};
  const fb = fallback?.customer ?? {};
  const customer = {
    name: fb.name || details.name || '',
    email: fb.email || details.email || '',
    phone: fb.phone || details.phone_number || '',
    line1: fb.line1 || '',
    line2: fb.line2 || undefined,
    city: fb.city || '',
    state: fb.state || '',
    postal_code: fb.postal_code || '',
    country,
    bachs_checkout: session.checkout_id,
    bachs_payment: session.charge?.payment_id,
    amount_paid_usd: +amount.toFixed(2),
  };

  await forgetPendingCheckout(orderId);
  const res = await recordOrder(
    { id: orderId, status: 'paid', paymentMethod: 'bachs', customer, items: useItems },
    { saveFirst: true, freeShipping },
  );
  return { paid: true, orderId, amount, duplicate: res.duplicate };
}
