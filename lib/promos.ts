/**
 * Store promotions. Pure functions with no side effects, so the SAME rules run
 * in the browser (what the customer sees) and on the server (what is charged).
 */
import type { Product } from '@/types';

// ─── Minimum order ───────────────────────────────────────────────────────────
// Merchandise total (after discounts, before shipping) must reach this.
export const MIN_ORDER_USD = 150;
export const meetsMinimum = (merchTotalUsd: number) => merchTotalUsd + 1e-9 >= MIN_ORDER_USD;
export const minOrderMessage = (merchTotalUsd: number) =>
  `Minimum order is $${MIN_ORDER_USD}. Add $${Math.max(0, MIN_ORDER_USD - merchTotalUsd).toFixed(2)} more to check out.`;

// ─── 1. Flash sales ─────────────────────────────────────────────────────────
// A flash sale lowers the price of specific products between two moments —
// either to a fixed `price` or by `percentOff` each product's normal price.
// Once `endsAt` passes, the normal price comes back automatically.
export interface FlashSale {
  id: string;
  title: string;
  productIds: string[];
  price?: number;        // fixed sale price
  percentOff?: number;   // or % off each product's normal price
  startsAt: string;      // ISO, UTC
  endsAt: string;        // ISO, UTC
  href?: string;         // where the site-wide banner links (default /shop)
  tagline?: string;      // banner text (default "Sale price $X — today only")
}

// Most Wanted Sale line-up, grouped by game. Order is the order on /most-wanted.
export const MOST_WANTED: { brand: Product['brand']; ids: string[] }[] = [
  { brand: 'pokemon',    ids: ['poke-30c-elite-trainer-box-en', 'poke-30c-booster-bundle-en', 'poke-prismatic-evo-etb-en'] },
  { brand: 'onepiece',   ids: ['op-op17-the-world-s-strongest-warriors-booster-box', 'op-op16-the-time-of-battle-booster-box', 'op-op17-double-pack-set-vol-12'] },
  { brand: 'mtg',        ids: ['mtg-tcgp-692980', 'mtg-tcgp-692983', 'mtg-marvel-play-booster-display'] },
  { brand: 'lorcana',    ids: ['lorcana-tcgp-706239', 'lorcana-tcgp-706240'] },
  { brand: 'riftbound',  ids: ['riftbound-radiance-booster-display', 'riftbound-vendetta-booster-display', 'riftbound-origins-booster-display', 'riftbound-spiritforged-booster-display'] },
  { brand: 'dragonball', ids: ['dbz-brightness-of-hope-booster-box'] },
  { brand: 'yugioh',     ids: ['ygo-tcgp-711263', 'ygo-tcgp-694826'] },
  { brand: 'starwars',   ids: ['swu-tcgp-710961', 'swu-tcgp-710968'] },
  { brand: 'digimon',    ids: ['digi-tcgp-711381', 'digimon-timeless-bonds-booster-box'] },
];
const MOST_WANTED_IDS = MOST_WANTED.flatMap(g => g.ids);

// Release Week line-up: sets dropping this week, grouped by set. Shown on /release-week.
export const RELEASE_WEEK: { brand: Product['brand']; set: string; releases: string; ids: string[] }[] = [
  { brand: 'onepiece', set: 'Extra Booster: Heroines Edition Vol.2 (EB05)', releases: '2026-10-30',
    ids: ['op-tcgp-711385', 'op-tcgp-711386', 'op-tcgp-711383'] },
  { brand: 'riftbound', set: 'Radiance', releases: '2026-10-30',
    ids: ['riftbound-radiance-booster-display', 'riftbound-radiance-booster-display-case', 'riftbound-radiance-vault-bundle', 'riftbound-radiance-showdown-decks-evelynn-vs-seraphine'] },
];

export const FLASH_SALES: FlashSale[] = [
  {
    id: 'eom-2026-09',
    title: 'End of Month Flash Sale',
    productIds: ['poke-30c-elite-trainer-box-en'],
    price: 89,
    startsAt: '2026-09-30T04:00:00Z',   // Sep 30, 12:00 AM New York time
    endsAt:   '2026-10-01T03:59:59Z',   // Sep 30, 11:59:59 PM New York time
  },
  {
    id: 'eom-2026-10',
    title: 'End of Month Flash Sale',
    productIds: ['poke-30c-elite-trainer-box-en'],
    price: 89,
    startsAt: '2026-10-31T04:00:00Z',   // Oct 31, 12:00 AM New York time
    endsAt:   '2026-11-01T03:59:59Z',   // Oct 31, 11:59:59 PM New York time
  },
  {
    // The most-demanded sealed product in every game (TCGplayer sales ranking,
    // checked 2026-10-27) plus the trendiest new drops. Shown on /most-wanted.
    id: 'most-wanted-2026-10',
    title: 'Most Wanted Sale',
    productIds: MOST_WANTED_IDS,
    percentOff: 10,
    startsAt: '2026-10-28T04:00:00Z',   // Oct 28, 12:00 AM New York time
    endsAt:   '2026-11-04T04:59:59Z',   // Nov 3, 11:59:59 PM New York time
    href: '/most-wanted',
    tagline: '10% off the most-wanted boxes in every game',
  },
  {
    // Pre-order the sets dropping this week for 10% off until the end of release day.
    id: 'release-week-2026-10-30',
    title: 'Release Week',
    productIds: RELEASE_WEEK.flatMap(g => g.ids),
    percentOff: 10,
    startsAt: '2026-10-27T04:00:00Z',   // Oct 27, 12:00 AM New York time
    endsAt:   '2026-10-31T03:59:59Z',   // Oct 30 (release day), 11:59:59 PM New York time
    href: '/release-week',
    tagline: '10% off pre-orders of this week’s new sets — One Piece EB05 & Riftbound Radiance',
  },
];

const running = (s: FlashSale, now: number) => now >= Date.parse(s.startsAt) && now <= Date.parse(s.endsAt);

/** A sale's price for one product. */
export function salePrice(s: FlashSale, p: Pick<Product, 'our_price_usd'>): number {
  if (s.price != null) return s.price;
  return +(p.our_price_usd * (1 - (s.percentOff ?? 0) / 100)).toFixed(2);
}

/** The best running sale on a product (lowest price wins when sales overlap). */
export function activeFlashSale(p: Pick<Product, 'id' | 'our_price_usd'>, now = Date.now()): { sale: FlashSale; price: number } | null {
  let best: { sale: FlashSale; price: number } | null = null;
  for (const s of FLASH_SALES) {
    if (!s.productIds.includes(p.id) || !running(s, now)) continue;
    const price = salePrice(s, p);
    if (price < p.our_price_usd && (!best || price < best.price)) best = { sale: s, price };
  }
  return best;
}

/** The flash sale to show in the site-wide banner — the one ending soonest. */
export function currentFlashSale(now = Date.now()): FlashSale | null {
  return FLASH_SALES.filter(s => running(s, now))
    .sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))[0] ?? null;
}

/** The price a product sells for at a given moment. */
export function priceOf(p: Pick<Product, 'id' | 'our_price_usd'>, now = Date.now()): number {
  return activeFlashSale(p, now)?.price ?? p.our_price_usd;
}

// ─── 3. Multi-buy ───────────────────────────────────────────────────────────
// Buy 2+ ETBs / booster boxes: every second one (the cheaper of each pair) is 10% off.
export const MULTI_BUY = {
  types: ['etb', 'booster_box'] as string[],
  rate: 0.10,
  label: 'Multi-buy: 10% off every 2nd ETB or Booster Box',
};

export interface PriceLine { unitPrice: number; quantity: number; productType: string }

export function multiBuyDiscount(lines: PriceLine[]): number {
  const units: number[] = [];
  for (const l of lines) {
    if (!MULTI_BUY.types.includes(l.productType)) continue;
    for (let q = 0; q < Math.max(0, Math.floor(l.quantity)); q++) units.push(l.unitPrice);
  }
  units.sort((a, b) => b - a);
  let off = 0;
  for (let i = 1; i < units.length; i += 2) off += units[i] * MULTI_BUY.rate;
  return +off.toFixed(2);
}

// ─── 2. Free gift ───────────────────────────────────────────────────────────
export const FREE_GIFT = {
  thresholdUsd: 250,
  label: 'Free booster pack',
};

/** Merchandise total (after discounts, before shipping) earns the gift. */
export const qualifiesForGift = (merchTotalUsd: number) => merchTotalUsd >= FREE_GIFT.thresholdUsd;

// ─── 6. Comeback offer (abandoned checkout) ─────────────────────────────────
export const COMEBACK = {
  hours: 72,
  label: 'Free shipping (welcome-back offer)',
};

/** Reads the expiry out of a comeback token without verifying it (display only). */
export function comebackTokenExpiry(token: string | null | undefined): number | null {
  if (!token) return null;
  try {
    const body = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(typeof atob === 'function' ? atob(body) : Buffer.from(body, 'base64').toString());
    return typeof json.e === 'number' ? json.e : null;
  } catch { return null; }
}
