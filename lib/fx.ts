// USD → AUD for the Australian PayPal account. Cached for an hour.
// Frankfurter is a public ECB rate; the fallback is only used if that is down.
const FALLBACK_AUD_PER_USD = 1.53;
let cache: { rate: number; exp: number } | null = null;

export async function audPerUsd(): Promise<number> {
  if (cache && Date.now() < cache.exp) return cache.rate;
  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=AUD', { cache: 'no-store' });
    const data = await res.json();
    const rate = Number(data?.rates?.AUD);
    if (res.ok && rate > 1 && rate < 3) {
      cache = { rate, exp: Date.now() + 60 * 60 * 1000 };
      return rate;
    }
  } catch {
    // Keep the fallback rate below++
  }
  return FALLBACK_AUD_PER_USD;
}
