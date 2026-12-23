import { getActiveDeals } from '@/lib/supabase';
import { MOCK_PRODUCTS } from '@/lib/mock-data';
import { ProductGrid } from '@/components/product/ProductGrid';
import { AddBundleButton } from '@/components/promo/AddBundleButton';
import { LotCollage } from '@/components/product/LotCollage';
import { BRAND_META } from '@/lib/brands';
import { priceOf, MULTI_BUY, FREE_GIFT, MIN_ORDER_USD } from '@/lib/promos';
import { rebuildOrderPricing } from '@/lib/orderRecord';
import { CASE_BUNDLE_RATE } from '@/lib/pricing';
import { LOT_DISCOUNT_RATE, HALF_CASE_BOXES, WHOLESALE_TARGET_USD, LOT_MIN_USD, lotResale } from '@/lib/bulkLots';
import { FREE_SHIPPING_THRESHOLD_USD } from '@/lib/shipping';
import { isComingSoon, formatDate } from '@/lib/utils';
import { Flame, Clock, Layers, Package, Gift, Truck, ShieldCheck, MessageCircle, Boxes } from 'lucide-react';
import type { Product } from '@/types';
import { pageSeo } from '@/lib/seo';

// Prices, stock and savings below all come from the live catalog and the same
// pricing code used at checkout, so what's shown here is what customers pay.
export const revalidate = 300;

export const metadata = pageSeo({
  title: 'Bulk Deals — Mixed-Set Sealed TCG at Wholesale-Friendly Prices',
  description:
    'Mix any sets and save: 10% off every 2nd booster box or ETB, extra 5% on orders with a case, a free booster pack over $250 and free US shipping over $1,000. Authentic sealed Pokémon, One Piece, Lorcana and Magic.',
  path: '/deals',
});

const BRANDS = ['pokemon', 'onepiece', 'lorcana', 'mtg'] as const;
const WHATSAPP = '13322728148';

// Items under this price (single mini packs etc.) aren't shown as bulk deals.
const MIN_DEAL_PRICE = 10;

const available = (p: Product) =>
  p.language === 'en' && !p.is_pre_order && !isComingSoon(p) && p.stock_quantity > 0
  && priceOf(p) >= MIN_DEAL_PRICE;
const savingPct = (p: Product) => (p.market_price_usd > 0 ? 1 - priceOf(p) / p.market_price_usd : 0);
const byBestDeal = (a: Product, b: Product) => savingPct(b) - savingPct(a) || b.stock_quantity - a.stock_quantity;
// Lowest price first; ties go to the bigger discount.
const byLowestPrice = (a: Product, b: Product) => priceOf(a) - priceOf(b) || byBestDeal(a, b);

/** Cheapest first, but only one product per set, so every selection mixes sets. */
function oneProductPerSet(products: Product[], n: number, order = byLowestPrice) {
  const seen = new Set<string>();
  const seenNames = new Set<string>();
  const out: Product[] = [];
  for (const p of [...products].sort(order)) {
    const set = (p.set_code || p.set_name).toLowerCase();
    // Same product filed under two sets (e.g. "Black Bolt — X" and "White Flare — X") counts once.
    const name = (p.set_name.split('—').pop() ?? p.set_name).trim().toLowerCase() + '|' + p.product_type;
    if (seen.has(set) || seenNames.has(name)) continue;
    seen.add(set);
    seenNames.add(name);
    out.push(p);
    if (out.length === n) break;
  }
  return out;
}

function picks(brand: string, types: string[], n: number) {
  return oneProductPerSet(
    MOCK_PRODUCTS.filter(p => p.brand === brand && types.includes(p.product_type) && available(p)), n);
}

/** Cheapest items from different sets, adding one at a time until the order
 *  clears the store minimum (so the bundle can actually be checked out). */
function budgetLot(products: Product[], minItems: number, maxItems = 10) {
  const ordered = oneProductPerSet(products, maxItems);
  const lot: Product[] = [];
  for (const p of ordered) {
    lot.push(p);
    const merch = rebuildOrderPricing(lot.map(x => ({ productId: x.id, quantity: 1 })), 'US');
    if (lot.length >= minItems && !merch.minimumError) break;
  }
  const ok = !rebuildOrderPricing(lot.map(x => ({ productId: x.id, quantity: 1 })), 'US').minimumError;
  return ok ? lot : [];
}

const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Exact checkout math for a ready-made bundle (US delivery). */
function bundleMath(products: Product[]) {
  const priced = rebuildOrderPricing(products.map(p => ({ productId: p.id, quantity: 1 })), 'US');
  const market = products.reduce((s, p) => s + p.market_price_usd, 0);
  const merch = +(priced.subtotal - priced.discount).toFixed(2);
  return { ...priced, market: +market.toFixed(2), merch, savedVsMarket: +(market - merch).toFixed(2) };
}

function BundleCard({ title, blurb, products }: { title: string; blurb: string; products: Product[] }) {
  if (products.length < 2) return null;
  const m = bundleMath(products);
  return (
    <div className="card p-5 flex flex-col">
      <div className="aspect-[16/9] bg-bg rounded-xl overflow-hidden mb-4">
        <LotCollage
          images={products.map(p => p.image_url)}
          max={products.length > 4 ? 9 : 4}
          label={`${products.length} items · ${new Set(products.map(p => p.set_code || p.set_name)).size} sets`}
        />
      </div>
      <h3 className="text-white font-bold text-lg">{title}</h3>
      <p className="text-muted text-sm mb-4">{blurb}</p>
      <ul className="space-y-2 mb-4 text-sm">
        {products.map(p => (
          <li key={p.id} className="flex items-center justify-between gap-3">
            <span className="text-gray-300 truncate">
              <span className="text-[10px] font-bold uppercase mr-1.5" style={{ color: BRAND_META[p.brand]?.primaryColor }}>
                {BRAND_META[p.brand]?.name.replace(/ TCG$/, '')}
              </span>
              {p.set_name}
            </span>
            <span className="text-white font-semibold flex-shrink-0">{usd(priceOf(p))}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-bg-border pt-3 space-y-1 text-sm mt-auto">
        <div className="flex justify-between text-muted"><span>Market value</span><span className="line-through">{usd(m.market)}</span></div>
        <div className="flex justify-between text-muted"><span>Our prices</span><span>{usd(m.subtotal)}</span></div>
        {m.discount > 0 && (
          <div className="flex justify-between text-green-400"><span>Bulk discounts</span><span>−{usd(m.discount)}</span></div>
        )}
        <div className="flex justify-between text-white font-bold text-base pt-1">
          <span>Bundle price</span><span className="text-accent">{usd(m.merch)}</span>
        </div>
        <p className="text-green-400 text-xs font-semibold">
          You save {usd(m.savedVsMarket)} vs market{m.freeGift ? ' + a free booster pack 🎁' : ''}
        </p>
      </div>
      <div className="mt-4"><AddBundleButton products={products} /></div>
    </div>
  );
}

export default async function DealsPage() {
  const deals = await getActiveDeals().catch(() => []);

  // Ready-made bundles from the best in-stock deals
  const allLots = MOCK_PRODUCTS.filter(p => p.product_type === 'bulk_lot' && p.stock_quantity > 0);
  const wholesale5k = allLots.filter(l => l.lot_kind === 'wholesale' || l.lot_kind === 'multi_case')
    .sort((a, b) => a.our_price_usd - b.our_price_usd);
  // Mixed half-case lots first, then single-set full cases; cheapest first within each.
  const caseLots = allLots.filter(l => l.lot_kind === 'mixed_case' || l.lot_kind === 'full_case')
    .sort((a, b) => (a.lot_kind === b.lot_kind ? 0 : a.lot_kind === 'mixed_case' ? -1 : 1) || a.our_price_usd - b.our_price_usd);
  const bestGain = [...caseLots].sort((a, b) => lotResale(b).marginPct - lotResale(a).marginPct || lotResale(b).gain - lotResale(a).gain)[0];
  const wholesaleLots = allLots.filter(l => l.lot_kind === 'mixed')
    .sort((a, b) => a.our_price_usd - b.our_price_usd);
  const cases = oneProductPerSet(
    MOCK_PRODUCTS.filter(p => p.product_type === 'case' && BRANDS.includes(p.brand as any) && available(p)), 10);
  const totalInStock = MOCK_PRODUCTS.filter(p => BRANDS.includes(p.brand as any)
    && ['booster_box', 'etb', 'bundle', 'case'].includes(p.product_type) && available(p)).length;

  const perks = [
    { icon: Layers, title: `${Math.round(MULTI_BUY.rate * 100)}% off every 2nd box or ETB`, text: 'Mix any sets and any brands — booster boxes and Elite Trainer Boxes all count toward the multi-buy discount.' },
    { icon: Boxes, title: `Extra ${Math.round(CASE_BUNDLE_RATE * 100)}% when you add a case`, text: 'Any order with a sealed case gets an extra discount on everything in the cart.' },
    { icon: Gift, title: `Free booster pack over $${FREE_GIFT.thresholdUsd}`, text: 'Added to your box automatically — no code needed.' },
    { icon: Truck, title: `Free US shipping over $${FREE_SHIPPING_THRESHOLD_USD.toLocaleString()}`, text: 'Insured and tracked, shipped in 1–2 business days.' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-surface to-bg-card p-8 sm:p-10 mb-10">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at 0% 0%, rgba(200,150,42,0.18) 0%, transparent 60%)' }} />
        <div className="relative max-w-3xl">
          <p className="text-accent font-semibold uppercase tracking-widest text-xs mb-2 flex items-center gap-1.5">
            <Flame className="w-4 h-4" /> Bulk Deals
          </p>
          <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight">
            Mix any sets. Buy more. Save more.
          </h1>
          <p className="text-muted mt-3 text-base sm:text-lg">
            Authentic, factory-sealed English Pokémon, One Piece, Disney Lorcana and Magic: The Gathering —
            booster boxes, ETBs, bundles and cases, priced below market with discounts that stack as your order grows.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 mt-5 text-sm">
            <span className="flex items-center gap-1.5 text-green-400"><ShieldCheck className="w-4 h-4" /> 100% authentic &amp; sealed</span>
            <span className="flex items-center gap-1.5 text-white"><Package className="w-4 h-4 text-accent" /> {totalInStock} products in stock now</span>
            <span className="flex items-center gap-1.5 text-white"><Truck className="w-4 h-4 text-accent" /> Ships in 1–2 business days</span>
          </div>
        </div>
      </div>

      {/* Wholesale — $5,000+ */}
      {wholesale5k.length > 0 && (
        <section className="mb-14">
          <div className="rounded-2xl border border-green-500/40 bg-gradient-to-r from-green-500/10 to-bg-card p-6 mb-5">
            <p className="text-green-400 font-semibold uppercase tracking-widest text-xs flex items-center gap-1.5 mb-1">
              <Boxes className="w-4 h-4" /> Wholesale — ${WHOLESALE_TARGET_USD.toLocaleString()}+ orders
            </p>
            <h2 className="text-2xl font-bold text-white">Wholesale lots for distributors &amp; card shops</h2>
            <p className="text-muted mt-1">
              <strong className="text-white">Wholesale Lots</strong> are half cases ({HALF_CASE_BOXES} boxes per set) across many sets;{' '}
              <strong className="text-white">Multi-Case Lots</strong> are full {HALF_CASE_BOXES * 2}-box cases, each from a different set.
              Tiers from $5K to $20K — one order, one shipment, {Math.round(LOT_DISCOUNT_RATE * 100)}% below our box prices,
              free insured US shipping, and the estimated resale value of every lot shown up front.
            </p>
          </div>
          <ProductGrid products={wholesale5k} />
          <div className="card mt-5 p-5 flex flex-col md:flex-row md:items-center gap-4 border-green-500/30">
            <div className="flex-1">
              <p className="text-white font-bold">Need a bigger or custom wholesale order?</p>
              <p className="text-muted text-sm">
                Choose your own sets, quantities or full sealed cases — message us and we&apos;ll send a wholesale quote, usually within 2 hours.
              </p>
            </div>
            <a
              href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi Apex TCG! I'm a wholesale buyer interested in a $${WHOLESALE_TARGET_USD.toLocaleString()}+ order. I'm looking for: `)}`}
              target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#25D366] hover:brightness-110 transition"
            >
              <MessageCircle className="w-5 h-5" /> Get a wholesale quote
            </a>
          </div>
        </section>
      )}

      {/* Cases & half cases for resellers */}
      {caseLots.length > 0 && (
        <section className="mb-14">
          <div className="rounded-2xl border border-mtg-gold/30 bg-gradient-to-r from-surface to-bg-card p-6 mb-5">
            <p className="text-mtg-gold font-semibold uppercase tracking-widest text-xs flex items-center gap-1.5 mb-1">
              <Boxes className="w-4 h-4" /> For retailers &amp; resellers
            </p>
            <h2 className="text-2xl font-bold text-white">Cases &amp; half-case lots from ${LOT_MIN_USD.toLocaleString()} — buy at lot price, resell at market</h2>
            <p className="text-muted mt-1">
              <strong className="text-white">Mixed Half-Case Lots</strong> combine half cases ({HALF_CASE_BOXES} sealed booster boxes per set)
              from several different sets. <strong className="text-white">Full Cases</strong> are {HALF_CASE_BOXES * 2} boxes of one set.
              Every lot is {Math.round(LOT_DISCOUNT_RATE * 100)}% below our already-discounted box prices, ships free in the US, and shows its
              estimated resale value and potential gain at current market prices.
            </p>
            {bestGain && (
              <p className="text-green-400 text-sm font-semibold mt-2">
                Best margin right now: {bestGain.set_name.replace(/\s*\(.*\)$/, '')} — est. gain +${lotResale(bestGain).gain.toFixed(0)} ({lotResale(bestGain).marginPct}%)
              </p>
            )}
          </div>
          {BRANDS.map(b => {
            const items = caseLots.filter(l => l.brand === b);
            if (!items.length) return null;
            return (
              <div key={b} className="mb-6">
                <h3 className="text-lg font-bold mb-3" style={{ color: BRAND_META[b]?.primaryColor }}>{BRAND_META[b]?.name}</h3>
                <ProductGrid products={items} />
              </div>
            );
          })}
          <p className="text-muted text-[11px]">
            Estimated gain = market value of the contents minus the lot price, before selling fees and shipping. Market prices change; not a guarantee of profit.
          </p>
        </section>
      )}

      {/* How the savings stack */}
      <h2 className="text-2xl font-bold text-white mb-4">How bulk savings stack</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-3">
        {perks.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-5">
            <Icon className="w-6 h-6 text-accent mb-3" />
            <p className="text-white font-bold">{title}</p>
            <p className="text-muted text-sm mt-1">{text}</p>
          </div>
        ))}
      </div>
      <p className="text-muted text-xs mb-12">
        Discounts apply automatically in the cart. Minimum order ${MIN_ORDER_USD}. Prices compared with current market value.
      </p>

      {/* Wholesale mixed-set lots — listings with their own lot price */}
      {wholesaleLots.length > 0 && (
        <section className="mb-14">
          <div className="rounded-2xl border border-green-500/30 bg-green-500/5 p-6 mb-5">
            <p className="text-green-400 font-semibold uppercase tracking-widest text-xs flex items-center gap-1.5 mb-1">
              <Boxes className="w-4 h-4" /> Wholesale lots
            </p>
            <h2 className="text-2xl font-bold text-white">
              Mixed-set wholesale lots — {Math.round(LOT_DISCOUNT_RATE * 100)}% below buying separately
            </h2>
            <p className="text-muted mt-1">
              ETBs, booster boxes and sealed cases from different sets, packed and shipped together as one order.
              Built for resellers, card shops and bulk buyers. Open a lot to see exactly what&apos;s inside.
            </p>
          </div>
          <ProductGrid products={wholesaleLots} />
        </section>
      )}

      {/* Best deals per brand */}
      {BRANDS.map(b => {
        const items = picks(b, ['booster_box', 'etb', 'bundle'], 5);
        if (!items.length) return null;
        const meta = BRAND_META[b];
        return (
          <section key={b} className="mb-12">
            <div className="flex items-end justify-between mb-4">
              <h2 className="text-2xl font-bold text-white">
                <span style={{ color: meta?.primaryColor }}>{meta?.name}</span> — lowest prices, mixed sets
              </h2>
              <a href={`/shop/${b}`} className="text-accent text-sm hover:underline">See all →</a>
            </div>
            <ProductGrid products={items} />
          </section>
        );
      })}

      {/* Cases */}
      <section className="mb-12">
        <div className="rounded-2xl border border-mtg-gold/30 bg-gradient-to-r from-surface to-bg-card p-6 mb-5">
          <p className="text-mtg-gold font-semibold uppercase tracking-widest text-xs flex items-center gap-1.5 mb-1">
            <Boxes className="w-4 h-4" /> Sealed cases
          </p>
          <h2 className="text-2xl font-bold text-white">Case pricing — extra {Math.round(CASE_BUNDLE_RATE * 100)}% off your whole order</h2>
          <p className="text-muted mt-1">Factory-sealed cases for resellers and serious collectors. Limited stock on each.</p>
        </div>
        <ProductGrid products={cases} />
      </section>

      {/* Wholesale quotes */}
      <section className="card p-6 sm:p-8 mb-12 border-green-500/30 bg-green-500/5 flex flex-col md:flex-row md:items-center gap-5">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-white">Buying 10+ boxes or multiple cases?</h2>
          <p className="text-muted mt-1">
            Resellers, card shops and bulk buyers: message us for a custom quote on larger quantities and mixed-set lots.
          </p>
        </div>
        <a
          href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hi Apex TCG! I'd like a bulk quote for: ")}`}
          target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#25D366] hover:brightness-110 transition"
        >
          <MessageCircle className="w-5 h-5" /> Get a bulk quote on WhatsApp
        </a>
      </section>

      {/* Time-limited flash deals (only shown when any are running) */}
      {deals.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
            <Flame className="w-6 h-6 text-onepiece" /> Flash Sales
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {deals.map((deal: any) => (
              <div key={deal.id} className="card p-6 border border-onepiece/30">
                <div className="flex items-start justify-between mb-3">
                  <span className="badge bg-onepiece/20 text-onepiece border border-onepiece/30">{deal.badge_label}</span>
                  <span className="flex items-center gap-1 text-muted text-xs"><Clock className="w-3.5 h-3.5" /> Ends {formatDate(deal.ends_at)}</span>
                </div>
                <h3 className="text-white font-bold">{deal.title}</h3>
                {deal.description && <p className="text-muted text-sm mt-1">{deal.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
