// Server-only Bold client. The secret key never goes to the browser.
// The identity key does: Bold's checkout button is built to receive it.
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { env, envOff } from '@/lib/env';

export const boldIdentity = () => env('BOLD_IDENTITY_KEY');
export const boldSecret = () => env('BOLD_SECRET_KEY');
export const boldConfigured = () => boldIdentity().length > 10 && boldSecret().length > 10;
export const boldCheckoutOn = () => boldConfigured() && !envOff('BOLD_CHECKOUT_ENABLED');

/** Bold's button takes a whole number of currency units, with no cents. */
export function boldDollars(totalUsd: number): string {
  const dollars = Math.round(totalUsd);
  if (!Number.isFinite(dollars) || dollars < 1) return '';
  return String(dollars);
}

/** SHA-256 of orderId + amount + currency + secret. Amount must match the button. */
export function boldIntegrity(orderId: string, amount: string, currency = 'USD'): string {
  return createHash('sha256').update(`${orderId}${amount}${currency}${boldSecret()}`).digest('hex');
}

/** Online payments in the merchant panel. Bold has no public per-sale URL. */
export const BOLD_PANEL_URL = 'https://panel.bold.co/panel/online-payments';

/**
 * Last webhook notification for an order reference. Bold asks that this stay
 * a fallback, so the dashboard only calls it when a paid order has no stored
 * transaction id.
 */
export async function boldPaymentId(orderId: string): Promise<string> {
  try {
    const res = await fetch(
      `https://integrations.api.bold.co/payments/webhook/notifications/${encodeURIComponent(orderId)}?is_external_reference=true`,
      {
        headers: { Authorization: `x-api-key ${boldIdentity()}`, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return '';
    const data = await res.json().catch(() => ({}));
    const notes: any[] = Array.isArray(data?.notifications) ? data.notifications : [];
    const hit = notes.find(n => n?.type === 'SALE_APPROVED') ?? notes[0];
    return String(hit?.data?.payment_id || hit?.subject || '');
  } catch {
    return '';
  }
}

export async function boldVoucher(orderId: string) {
  const res = await fetch(`https://payments.api.bold.co/v2/payment-voucher/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `x-api-key ${boldIdentity()}`, Accept: 'application/json' },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 404) return { payment_status: 'NO_TRANSACTION_FOUND' };
  if (!res.ok) {
    const err: any = new Error(data?.detail || data?.message || data?.error || `Bold request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/** True when Bold signed this raw body with the secret key. */
export function verifyBoldWebhook(rawBody: string, signature: string | null): boolean {
  if (!signature || !boldSecret()) return false;
  const encoded = Buffer.from(rawBody, 'utf8').toString('base64');
  const expected = createHmac('sha256', boldSecret()).update(encoded).digest('hex');
  const left = Buffer.from(expected);
  const right = Buffer.from(signature.trim());
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
