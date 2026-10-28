// Server-only Bachs client. The secret key never goes to the browser.
import { createHmac, timingSafeEqual } from 'crypto';
import { env, envOff } from '@/lib/env';

export const bachsKey = () => env('BACHS_API_KEY');
export const bachsConfigured = () => /^sk_(live|sandbox)_/.test(bachsKey());
export const bachsCheckoutOn = () => bachsConfigured() && !envOff('BACHS_CHECKOUT_ENABLED');

export function bachsBase(): string {
  return bachsKey().startsWith('sk_sandbox_')
    ? 'https://sandbox-api.bachs.io'
    : 'https://api.bachs.io';
}

export async function bachsApi(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}) {
  const res = await fetch(`${bachsBase()}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${bachsKey()}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.idempotencyKey ? { 'Idempotency-Key': init.idempotencyKey } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data?.detail || data?.message || data?.error || `Bachs request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error_code;
    throw err;
  }
  return data;
}

/** Decimal string in major units, which is what Bachs requires. */
export const bachsMoney = (n: number) => n.toFixed(2);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** True when the raw body was signed by Bachs with this endpoint's secret. */
export function verifyBachsWebhook(rawBody: string, headers: Headers, secret: string): boolean {
  const now = Date.now() / 1000;
  const fresh = (timestamp: number) => timestamp > 0 && Math.abs(now - timestamp) <= 300;
  const digest = (timestamp: number) =>
    createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');

  const v2 = headers.get('x-bachs-signature-v2');
  if (v2) {
    const parts = v2.split(',').map(p => {
      const i = p.indexOf('=');
      return i === -1 ? ['', ''] : [p.slice(0, i), p.slice(i + 1)];
    });
    const timestamp = Number(parts.find(([k]) => k === 't')?.[1]);
    if (!fresh(timestamp)) return false;
    const expected = digest(timestamp);
    return parts.filter(([k]) => k === 'v1').some(([, sig]) => safeEqual(expected, sig));
  }

  const signature = headers.get('x-bachs-signature');
  const timestamp = Number(headers.get('x-bachs-timestamp'));
  if (!signature || !fresh(timestamp)) return false;
  return safeEqual(digest(timestamp), signature);
}
