// Wholesale bulk lots: ready-made bundles sold as ONE listing at a discounted
// lot price. Regular product prices are untouched — the discount only exists
// on these lot listings.
//
//   • Half Case  — 3 booster boxes of one set (half of a standard 6-box case)
//   • Mixed Case — two half cases from different sets (3 + 3 boxes)
//   • Mixed lots — ETBs, booster boxes and cases from different sets
//
// Lots are built from the live catalog each time the site builds: every
// component is in stock and released. The lot price is the components'
// combined store price minus LOT_DISCOUNT_RATE. Each lot also shows its
// estimated resale value (market price of the contents) so resellers can see
// the potential gain.
import type { Product } from '@/types';

/** Discount on a lot vs buying its contents one by one. Change here to adjust every lot. */
export const LOT_DISCOUNT_RATE = 0.10;

/** Boxes in a half case (a standard booster box case holds 6). */
export const HALF_CASE_BOXES = 3;

// Listings that look mispriced in the catalog — never put inside a lot until checked.
const EXCLUDE = new Set([
  'poke-me05-pokemon-center-elite-trainer-box-case-exclusive-en',
  'mtg-marvel-commander-deck-case',
  'poke-sv11b-trick-or-trade-booster-bundle-2023-mini-booster-pack-en',
  'poke-sv11w-trick-or-trade-booster-bundle-2023-mini-booster-pack-en',
]);

// Shipping weight units per component (mirrors lib/shipping.ts).
const UNITS: Record<string, number> = { etb: 3, booster_box: 5, case: 20, display_case: 6, bundle: 3 };

const TYPE_WORD: Record<string, [string, string]> = {
  etb: ['ETB', 'ETBs'], booster_box: ['Booster Box', 'Booster Boxes'], case: ['Case', 'Cases'], bundle: ['Bundle', 'Bundles'],
};

const BRAND_NAME: Record<string, string> = {
  pokemon: 'Pokémon', onepiece: 'One Piece', lorcana: 'Disney Lorcana', mtg: 'Magic: The Gathering',
};

type Pick = { p: Product; qty: number };

interface MixedSpec {
  id: string;
  brand: Product['brand'];
  title: string;
  tag: string;
  parts: { type: string; count: number }[];      // one product per set, e.g. 5 ETBs + 5 boxes + 1 case
}

const MIXED_LOTS: MixedSpec[] = [
  { id: 'lot-pokemon-starter',     brand: 'pokemon',  tag: 'Starter',     title: 'Pokémon Mixed-Set Starter Lot',
    parts: [{ type: 'etb', count: 3 }, { type: 'booster_box', count: 3 }] },
  { id: 'lot-pokemon-reseller',    brand: 'pokemon',  tag: 'Reseller',    title: 'Pokémon Mixed-Set Reseller Lot',
    parts: [{ type: 'etb', count: 5 }, { type: 'booster_box', count: 5 }, { type: 'case', count: 1 }] },
  { id: 'lot-pokemon-distributor', brand: 'pokemon',  tag: 'Distributor', title: 'Pokémon Mixed-Set Distributor Lot',
    parts: [{ type: 'etb', count: 8 }, { type: 'booster_box', count: 8 }, { type: 'case', count: 2 }] },
  { id: 'lot-onepiece-reseller',   brand: 'onepiece', tag: 'Reseller',    title: 'One Piece Mixed-Set Box Lot',
    parts: [{ type: 'booster_box', count: 6 }, { type: 'case', count: 1 }] },
  { id: 'lot-lorcana-reseller',    brand: 'lorcana',  tag: 'Reseller',    title: 'Disney Lorcana Mixed-Set Box Lot',
    parts: [{ type: 'booster_box', count: 5 }, { type: 'case', count: 1 }] },
  { id: 'lot-mtg-reseller',        brand: 'mtg',      tag: 'Reseller',    title: 'Magic: The Gathering Mixed-Set Lot',
    parts: [{ type: 'booster_box', count: 6 }, { type: 'case', count: 1 }] },
];

/** No lot is listed below this price. Smaller lots are grown (more half cases) or dropped. */
export const LOT_MIN_USD = 2000;

/** Smallest wholesale tier (used for the page heading). */
export const WHOLESALE_TARGET_USD = 5000;

/** Wholesale half-case lots: built up half case by half case (different sets) to each of these. */
const WHOLESALE_TIERS = [5000, 10000, 15000];

/** Multi-case lots: full 6-box cases of different sets, built up to each of these. */
const MULTI_CASE_TIERS = [5000, 10000, 20000];

// How many single-set full cases to offer per game.
const HALF_CASES_PER_BRAND: Record<string, number> = { pokemon: 6, onepiece: 6, lorcana: 6, mtg: 6 };

const tierLabel = (usd: number) => `$${usd / 1000}K`;

const usable = (p: Product, today: string) =>
  p.language === 'en' && !p.is_pre_order && p.release_date <= today && p.stock_quantity > 0
  && p.our_price_usd >= 20 && !EXCLUDE.has(p.id);

// Boxes above this are vintage/collector pieces, not reseller stock — kept out of case lots.
const MAX_CASE_BOX_USD = 1000;

// Full-size, current-market booster boxes only (a "Half Booster Box" isn't a case-able box).
const isFullBox = (p: Product) =>
  p.product_type === 'booster_box' && !/half booster box/i.test(p.set_name) && p.our_price_usd <= MAX_CASE_BOX_USD;

const setKey = (p: Product) => (p.set_code || p.set_name).toLowerCase();
// "The Time of Battle Booster Box" -> "The Time of Battle" (for lot titles that already say "Booster Boxes").
const setTitle = (p: Product) => p.set_name.replace(/\s*[—-]?\s*(Play\s+)?Booster (Box|Display)$/i, '').trim();
// Rounded to whole percent so tiny rounding differences don't decide the pick.
const saving = (p: Product) => (p.market_price_usd > 0 ? Math.round((1 - p.our_price_usd / p.market_price_usd) * 100) : 0);
const bestValue = (a: Product, b: Product) =>
  saving(b) - saving(a) || b.stock_quantity - a.stock_quantity || a.our_price_usd - b.our_price_usd;

function makeLot(id: string, brand: Product['brand'], name: string, tag: string, kind: string, picks: Pick[], now: string): Product {
  const retail = +picks.reduce((s, x) => s + x.p.our_price_usd * x.qty, 0).toFixed(2);
  const market = +picks.reduce((s, x) => s + x.p.market_price_usd * x.qty, 0).toFixed(2);
  const lotPrice = +(retail * (1 - LOT_DISCOUNT_RATE)).toFixed(2);
  const cover = picks.find(x => x.p.product_type === 'case')?.p ?? picks.find(x => x.p.product_type === 'booster_box')?.p ?? picks[0].p;
  return {
    id, brand,
    language: 'en',
    product_type: 'bulk_lot',
    set_name: name,
    set_code: 'LOT',
    image_url: cover.image_url,
    release_date: '2020-01-01',
    // How many complete lots current stock can make.
    stock_quantity: Math.min(...picks.map(x => Math.floor(x.p.stock_quantity / x.qty))),
    condition: 'sealed',
    market_price_usd: market,
    our_price_usd: lotPrice,
    last_price_sync: now,
    is_pre_order: false,
    slug: id,
    created_at: now,
    updated_at: now,
    lot_tag: tag,
    lot_kind: kind,
    lot_retail_usd: retail,
    lot_set_count: new Set(picks.map(x => setKey(x.p))).size,
    ship_units: picks.reduce((s, x) => s + (UNITS[x.p.product_type] ?? 3) * x.qty, 0),
    lot_items: picks.map(x => ({
      id: x.p.id, name: x.p.set_name, type: x.p.product_type, price: x.p.our_price_usd,
      slug: x.p.slug, image: x.p.image_url, qty: x.qty, market: x.p.market_price_usd,
    })),
  };
}

export function buildBulkLots(catalog: Product[]): Product[] {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const lots: Product[] = [];

  // ── Half cases and mixed cases (booster boxes, 3 per set) ────────────────
  for (const [brand, howMany] of Object.entries(HALF_CASES_PER_BRAND)) {
    const boxes = catalog
      .filter(p => p.brand === brand && isFullBox(p) && usable(p, today) && p.stock_quantity >= HALF_CASE_BOXES)
      .sort(bestValue);
    const seen = new Set<string>();
    const perSet = boxes.filter(p => (seen.has(setKey(p)) ? false : (seen.add(setKey(p)), true)));

    const lotValue = (picks: Pick[]) =>
      picks.reduce((s, x) => s + x.p.our_price_usd * x.qty, 0) * (1 - LOT_DISCOUNT_RATE);

    // Full cases: 6 boxes of one set, only where that reaches the lot minimum.
    perSet
      .filter(p => p.stock_quantity >= HALF_CASE_BOXES * 2 && lotValue([{ p, qty: HALF_CASE_BOXES * 2 }]) >= LOT_MIN_USD)
      .slice(0, howMany)
      .forEach(p => {
        lots.push(makeLot(
          `lot-full-case-${p.id}`, p.brand,
          `Full Case — ${setTitle(p)} (${HALF_CASE_BOXES * 2} Booster Boxes)`,
          'Full Case', 'full_case', [{ p, qty: HALF_CASE_BOXES * 2 }], now,
        ));
      });

    // Mixed half-case lots: half cases from different sets, added until the lot
    // reaches the minimum. Up to two per game, using different sets each.
    let cursor = 0;
    for (let n = 1; n <= 2; n++) {
      const group: Pick[] = [];
      while (cursor < perSet.length && lotValue(group) < LOT_MIN_USD) {
        group.push({ p: perSet[cursor++], qty: HALF_CASE_BOXES });
      }
      if (group.length < 2 || lotValue(group) < LOT_MIN_USD) break;
      lots.push(makeLot(
        `lot-mixed-case-${brand}-${n}`, group[0].p.brand,
        `${BRAND_NAME[brand] ?? brand} Mixed Half-Case Lot ${n} — ${group.length * HALF_CASE_BOXES} Booster Boxes from ${group.length} Sets`,
        'Mixed Half Cases', 'mixed_case', group, now,
      ));
    }

    // Builds a lot by adding one set at a time (qty boxes each) until it reaches the target.
    const buildToTarget = (sets: Product[], qty: number, target: number): Pick[] | null => {
      const out: Pick[] = [];
      for (const p of sets) {
        if (lotValue(out) >= target) break;
        out.push({ p, qty });
      }
      return lotValue(out) >= target ? out : null;
    };

    // Wholesale tiers: half cases of different sets.
    for (const target of WHOLESALE_TIERS) {
      const picks = buildToTarget(perSet, HALF_CASE_BOXES, target);
      if (!picks) break;                                   // stock can't reach this tier (or any higher)
      const boxCount = picks.length * HALF_CASE_BOXES;
      lots.push(makeLot(
        target === WHOLESALE_TIERS[0] ? `lot-wholesale-${brand}` : `lot-wholesale-${brand}-${target / 1000}k`,
        picks[0].p.brand,
        `${BRAND_NAME[brand] ?? brand} Wholesale Lot ${tierLabel(target)} — ${boxCount} Booster Boxes from ${picks.length} Sets`,
        `Wholesale ${tierLabel(target)}`, 'wholesale', picks, now,
      ));
    }

    // Multi-case tiers: full 6-box cases of different sets.
    const fullSets = perSet.filter(p => p.stock_quantity >= HALF_CASE_BOXES * 2);
    for (const target of MULTI_CASE_TIERS) {
      const picks = buildToTarget(fullSets, HALF_CASE_BOXES * 2, target);
      if (!picks || picks.length < 2) break;
      lots.push(makeLot(
        `lot-multi-case-${brand}-${target / 1000}k`, picks[0].p.brand,
        `${BRAND_NAME[brand] ?? brand} Multi-Case Lot ${tierLabel(target)} — ${picks.length} Full Cases (${picks.length * HALF_CASE_BOXES * 2} Booster Boxes) from ${picks.length} Sets`,
        `Multi-Case ${tierLabel(target)}`, 'multi_case', picks, now,
      ));
    }

  }

  // ── Mixed-set lots (one product per set) ─────────────────────────────────
  for (const spec of MIXED_LOTS) {
    const usedSets = new Set<string>();
    const picks: Pick[] = [];
    let complete = true;
    for (const part of spec.parts) {
      const pool = catalog
        .filter(p => p.brand === spec.brand && p.product_type === part.type && usable(p, today))
        .sort(bestValue);
      let got = 0;
      for (const p of pool) {
        if (got === part.count) break;
        if (usedSets.has(setKey(p) + part.type)) continue;
        usedSets.add(setKey(p) + part.type);
        picks.push({ p, qty: 1 });
        got++;
      }
      if (got < part.count) { complete = false; break; }
    }
    if (!complete || !picks.length) continue;     // not enough stock to build this lot

    const summary = spec.parts
      .map(pt => `${pt.count} ${TYPE_WORD[pt.type]?.[pt.count === 1 ? 0 : 1] ?? pt.type}`)
      .join(' + ');
    lots.push(makeLot(spec.id, spec.brand, `${spec.title} — ${summary}`, spec.tag, 'mixed', picks, now));
  }

  // No lot under the minimum value; must be in stock.
  return lots.filter(l => l.stock_quantity > 0 && l.our_price_usd >= LOT_MIN_USD);
}

/** Estimated resale value (market price of the contents) and gain vs the lot price. */
export function lotResale(p: Product) {
  const resale = p.market_price_usd;
  return { resale, gain: +(resale - p.our_price_usd).toFixed(2), marginPct: resale > 0 ? Math.round((1 - p.our_price_usd / resale) * 100) : 0 };
}
