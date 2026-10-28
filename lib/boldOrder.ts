// Confirm a Bold sale against their voucher, then record the order once.
import { boldVoucher } from '@/lib/bold';
import { recordOrder } from '@/lib/orderRecord';
import { forgetPendingCheckout, getPendingCheckout } from '@/lib/pendingCheckout';

/**
 * Read the sale from Bold and, if it was approved for this order, save it as
 * paid. Safe to call from the return page and a webhook.
 */
export async function fulfillBoldOrder(orderId: string, fallback?: any) {
  if (!orderId.startsWith('APX-')) return { paid: false, status: 'invalid', error: 'Unknown order' };
  if (fallback?.id && fallback.id !== orderId) {
    return { paid: false, status: 'invalid', error: 'Payment does not match this order' };
  }

  const voucher = await boldVoucher(orderId);
  const status = String(voucher?.payment_status ?? '').toUpperCase();
  if (status !== 'APPROVED') {
    return { paid: false, status: status || 'pending', orderId };
  }
  if (voucher.reference_id && voucher.reference_id !== orderId) {
    return { paid: false, status: 'invalid', error: 'Payment does not match this order' };
  }

  const pending = await getPendingCheckout(orderId);
  const useItems = (fallback?.items?.length ? fallback.items : pending?.items) ?? [];
  if (!useItems.length) return { paid: false, status: 'invalid', error: 'This payment has no items' };

  const country = String(fallback?.customer?.country || pending?.country || 'US');
  const expectedUsd = Number(fallback?.total || pending?.total || 0);
  const charged = Math.round(expectedUsd);
  if (charged < 1) return { paid: false, status: 'invalid', error: 'This payment has no total' };
  const reported = Number(voucher.total);
  // Bold settles USD sales into COP, so the voucher total is either the
  // whole-dollar charge or a peso amount far larger than the order.
  const usdMatch = Number.isFinite(reported) && reported + 0.01 >= charged && reported <= charged + 1;
  const copMatch = Number.isFinite(reported) && reported >= charged * 1500;
  if (Number.isFinite(reported) && !usdMatch && !copMatch) {
    console.error(`Bold amount mismatch for ${orderId}: voucher ${voucher.total}, expected ${charged} USD`);
    return { paid: false, status: 'mismatch', error: 'Payment amount does not match this order. Please contact us.' };
  }

  const fb = fallback?.customer ?? pending?.customer ?? {};
  const customer = {
    name: fb.name || '',
    email: fb.email || voucher.payer_email || '',
    phone: fb.phone || '',
    line1: fb.line1 || '',
    line2: fb.line2 || undefined,
    city: fb.city || '',
    state: fb.state || '',
    postal_code: fb.postal_code || '',
    country,
    bold_order: orderId,
    bold_transaction: voucher.transaction_id,
    amount_paid_usd: charged,
  };

  await forgetPendingCheckout(orderId);
  const res = await recordOrder(
    { id: orderId, status: 'paid', paymentMethod: 'bold', customer, items: useItems },
    { saveFirst: true },
  );
  return { paid: true, orderId, amount: charged, duplicate: res.duplicate };
}
