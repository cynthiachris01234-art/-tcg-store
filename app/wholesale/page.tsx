import Link from 'next/link';
import { MOCK_PRODUCTS } from '@/lib/mock-data';
import { LOT_DISCOUNT_RATE, HALF_CASE_BOXES, LOT_MIN_USD, lotResale } from '@/lib/bulkLots';
import { FREE_SHIPPING_THRESHOLD_USD } from '@/lib/shipping';
import { BRAND_META } from '@/lib/brands';
import { formatDate } from '@/lib/utils';
import { pageSeo } from '@/lib/seo';
import type { Product } from '@/types';
import { B2BForm } from './B2BForm';
import { ProfitCalculator } from './ProfitCalculator';
import {
  Briefcase, Store, Globe, Video, Rocket, ShieldCheck, Layers, TrendingUp, Truck, MessageCircle,
  Package, ClipboardList, CreditCard, Repeat,
} from 'lucide-react';

// Business-to-business page: everything a reseller or new TCG business needs
// to buy in bulk. Pricing figures come from the live bulk lots (lib/bulkLots.ts).
export const revalidate = 300;

export const metadata = pageSeo({
  title: 'B2B Wholesale — Start Your TCG Business',
  description:
    'Wholesale sealed Pokémon, One Piece, Lorcana and Magic for resellers, card shops and new TCG businesses. Wholesale orders from $2,000, mixed sets for your budget, free insured US shipping and fast WhatsApp support.',
  path: '/wholesale',
});

const WHATSAPP = '13322728148';
const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

const SUPPLY_GAMES = ['pokemon', 'onepiece', 'mtg', 'lorcana', 'yugioh', 'starwars', 'riftbound', 'digimon', 'dragonball'] as const;
const TYPE_LABEL: Record<string, string> = {
  booster_box: 'Booster boxes', case: 'Sealed cases', etb: 'Elite Trainer Boxes', bundle: 'Booster bundles',
  booster_pack: 'Booster packs', blister: 'Blisters', premium_collection: 'Collections & tins', upc: 'Ultra Premium Collections',
  spc: 'Super Premium Collections', display_case: 'Display cases', build_battle: 'Build & Battle boxes', poster_collection: 'Poster collections',
};

export default function WholesalePage() {
  // Average of how far wholesale lot prices sit below market value today (for the calculator and copy).
  const lots = MOCK_PRODUCTS.filter(p => p.product_type === 'bulk_lot' && p.stock_quantity > 0);
  const avgMargin = lots.length ? Math.round(lots.reduce((s, l) => s + lotResale(l).marginPct, 0) / lots.length) : 30;

  // Live supplier figures from the catalog (sealed products only — no lots or single cards).
  const today = new Date().toISOString().slice(0, 10);
  const sealed = MOCK_PRODUCTS.filter(p => !['bulk_lot', 'single_card'].includes(p.product_type));
  const inStock = sealed.filter(p => p.stock_quantity > 0 && (p.release_date <= today || p.early_stock));
  const setKey = (p: typeof sealed[0]) => `${p.brand}|${(p.set_code || p.set_name).toLowerCase()}`;
  const upcoming = sealed.filter(p => p.release_date > today && !p.early_stock);
  const seenSets = new Set<string>();
  const upcomingSets: Product[] = [...upcoming]
    .sort((a, b) => a.release_date.localeCompare(b.release_date))
    .filter(p => !seenSets.has(setKey(p)) && !!seenSets.add(setKey(p)))
    .slice(0, 8);
  const languages = Array.from(new Set(inStock.map(p => p.language.toUpperCase())));
  const supply = SUPPLY_GAMES.map(g => {
    const items = inStock.filter(p => p.brand === g);
    return {
      brand: g,
      meta: BRAND_META[g],
      products: items.length,
      sets: new Set(items.map(setKey)).size,
      types: Array.from(new Set(items.map(p => TYPE_LABEL[p.product_type] ?? 'Other'))).sort(),
    };
  }).filter(g => g.products > 0);
  const facts = [
    { k: 'Games stocked', v: String(supply.length) },
    { k: 'Sealed products in stock', v: inStock.length.toLocaleString() },
    { k: 'Different sets', v: new Set(inStock.map(setKey)).size.toLocaleString() },
    { k: 'Upcoming pre-order lines', v: upcoming.length.toLocaleString() },
    { k: 'Order to dispatch', v: '1–2 business days' },
    { k: 'Quote response', v: 'Usually under 2 hours' },
  ];

  const forWho = [
    { icon: Rocket, title: 'New businesses', text: 'Starting out? Get a ready-made mix of in-demand sets instead of guessing what to buy.' },
    { icon: Globe, title: 'Online resellers', text: 'Stock eBay, TCGplayer, Whatnot, Facebook or your own store with sealed product bought below market.' },
    { icon: Store, title: 'Card shops', text: 'Keep shelves full across Pokémon, One Piece, Lorcana and Magic with one supplier and one shipment.' },
    { icon: Video, title: 'Live breakers', text: 'Buy half cases and full cases of the same set for breaks, or mixed lots for variety streams.' },
  ];
  const why = [
    { icon: TrendingUp, title: `${Math.round(LOT_DISCOUNT_RATE * 100)}% below our box prices`, text: `Wholesale orders are priced below our already-discounted store prices — about ${avgMargin}% under current market value on average.` },
    { icon: Layers, title: 'Mix any sets', text: `Half cases (${HALF_CASE_BOXES} boxes per set) and full cases across as many sets as you like, so your stock isn't riding on one release.` },
    { icon: ShieldCheck, title: '100% authentic, factory sealed', text: 'Every product is sealed English product. See our returns policy for damaged or incorrect items.' },
    { icon: Truck, title: 'Free insured US shipping', text: `On orders over ${usd(FREE_SHIPPING_THRESHOLD_USD)}, tracked and packed together, shipped in 1–2 business days.` },
    { icon: Package, title: 'Quotes built for your budget', text: 'Tell us your budget and games — we put together the mix and show its estimated resale value before you buy.' },
    { icon: MessageCircle, title: 'Direct WhatsApp support', text: 'Talk to us about sets, quantities or a custom order — we usually reply within 2 hours.' },
  ];
  const steps = [
    { icon: ClipboardList, title: 'Apply or message us', text: 'Use the form below or WhatsApp us with your budget, the games you want and how you sell.' },
    { icon: MessageCircle, title: 'We confirm stock & quote', text: 'For custom orders we confirm availability and send your quote, usually within 2 hours.' },
    { icon: CreditCard, title: 'Order & pay', text: 'Check out on the site, or for custom orders we send your payment details directly.' },
    { icon: Repeat, title: 'Receive, sell, restock', text: 'Packed and shipped in 1–2 business days. Come back when you need more — we keep your preferences.' },
  ];
  const faqs = [
    { q: 'What is the minimum for wholesale orders?', a: `Wholesale orders start at ${usd(LOT_MIN_USD)}. You can also order single products on the site (store minimum $150) or browse ready-made lots on our Bulk Deals page.` },
    { q: 'Can I choose my own sets and quantities?', a: 'Yes. Apply with the form below or message us on WhatsApp with what you want, and we will put together a custom quote from current stock.' },
    { q: 'Is the product sealed and authentic?', a: 'Yes — every item is factory-sealed English product. If anything arrives damaged or incorrect, our returns policy covers it.' },
    { q: 'How fast do you ship, and to where?', a: `Orders ship in 1–2 business days with tracking and insurance. US shipping is free over ${usd(FREE_SHIPPING_THRESHOLD_USD)}; we also ship internationally.` },
    { q: 'How is the resale value calculated?', a: 'It is the current market price of each product in your order. Real selling prices vary and marketplace fees apply — use the profit calculator to estimate yours.' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-surface to-bg-card p-8 sm:p-12 mb-12">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at 100% 0%, rgba(34,197,94,0.15) 0%, transparent 55%), radial-gradient(ellipse at 0% 100%, rgba(200,150,42,0.15) 0%, transparent 55%)' }} />
        <div className="relative max-w-3xl">
          <p className="text-accent font-semibold uppercase tracking-widest text-xs mb-2 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4" /> Apex TCG for Business
          </p>
          <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight">Start and grow your TCG business with wholesale sealed product</h1>
          <p className="text-muted mt-4 text-base sm:text-lg">
            Wholesale sealed Pokémon, One Piece, Lorcana and Magic — half cases, full cases and mixed-set orders
            priced below market, put together for your budget.
          </p>
          <div className="flex flex-wrap gap-3 mt-6">
            <a href="#apply" className="btn-primary px-6 py-3 font-bold">Apply for wholesale</a>
            <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hi Apex TCG! I'm interested in buying wholesale to start/grow my business.")}`}
              target="_blank" rel="noopener noreferrer"
              className="px-6 py-3 rounded-xl font-bold text-white bg-[#25D366] hover:brightness-110 transition flex items-center gap-2">
              <MessageCircle className="w-5 h-5" /> WhatsApp us
            </a>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 text-sm">
            <span className="text-white">Wholesale orders from <strong className="text-accent">{usd(LOT_MIN_USD)}</strong></span>
            <span className="text-white">Avg. <strong className="text-green-400">{avgMargin}%</strong> below market value</span>
          </div>
        </div>
      </div>

      {/* Who it's for */}
      <h2 className="text-2xl font-bold text-white mb-4">Who it&apos;s for</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
        {forWho.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-5">
            <Icon className="w-6 h-6 text-accent mb-3" />
            <p className="text-white font-bold">{title}</p>
            <p className="text-muted text-sm mt-1">{text}</p>
          </div>
        ))}
      </div>

      {/* Why Apex */}
      <h2 className="text-2xl font-bold text-white mb-4">Why buy wholesale from Apex TCG</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-14">
        {why.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-5 flex gap-4">
            <div className="w-10 h-10 rounded-xl bg-accent/15 flex items-center justify-center flex-shrink-0"><Icon className="w-5 h-5 text-accent" /></div>
            <div>
              <p className="text-white font-bold">{title}</p>
              <p className="text-muted text-sm mt-1">{text}</p>
            </div>
          </div>
        ))}
      </div>

      {/* About us as a supplier */}
      <section className="mb-14">
        <h2 className="text-2xl font-bold text-white mb-1">Apex TCG as your supplier</h2>
        <p className="text-muted mb-5 max-w-3xl">
          We&apos;re an online sealed-product supplier for trading card games. We keep a large live stock of booster boxes,
          cases, Elite Trainer Boxes and collections across the major games, price everything against the market every week,
          and ship business orders packed, tracked and insured. These figures come straight from our current stock.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
          {facts.map(f => (
            <div key={f.k} className="card p-4">
              <p className="text-accent font-black text-xl sm:text-2xl leading-tight">{f.v}</p>
              <p className="text-muted text-xs mt-1">{f.k}</p>
            </div>
          ))}
        </div>

        <h3 className="text-white font-bold text-lg mb-3">What we supply</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {supply.map(g => (
            <Link key={g.brand} href={`/shop/${g.brand}`} className="card p-5 hover:border-accent/50 transition-colors">
              <p className="font-bold" style={{ color: g.meta.primaryColor }}>{g.meta.name}</p>
              <p className="text-white text-sm mt-1">{g.products} products in stock · {g.sets} sets</p>
              <p className="text-muted text-xs mt-2">{g.types.join(' · ')}</p>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card p-5">
            <h3 className="text-white font-bold text-lg mb-1">Pre-order allocation on new sets</h3>
            <p className="text-muted text-sm mb-3">
              Reserve cases and boxes of upcoming releases now — they ship on release day. Business buyers can ask us
              to hold a larger allocation.
            </p>
            {upcomingSets.length > 0 ? (
              <ul className="space-y-1.5 text-sm">
                {upcomingSets.map(p => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <Link href={`/product/${p.slug}`} className="text-white hover:text-accent truncate">
                      <span style={{ color: BRAND_META[p.brand].primaryColor }}>{BRAND_META[p.brand].name}</span> — {p.set_name}
                    </Link>
                    <span className="text-muted flex-shrink-0">{formatDate(p.release_date)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-muted text-sm">No open pre-orders right now — ask us what&apos;s coming next.</p>}
            <Link href="/releases" className="inline-block text-accent text-sm mt-3 hover:underline">See all releases →</Link>
          </div>
          <div className="card p-5">
            <h3 className="text-white font-bold text-lg mb-3">Ordering, shipping &amp; payment</h3>
            <ul className="space-y-2.5 text-sm text-muted">
              <li><strong className="text-white">Product:</strong> factory-sealed {languages.length > 1 ? `product (${languages.join(', ')})` : 'English product'} — no resealed or repacked items.</li>
              <li><strong className="text-white">Dispatch:</strong> packed together and shipped in 1–2 business days, with tracking and insurance on every order.</li>
              <li><strong className="text-white">Where we ship:</strong> United States (free over {usd(FREE_SHIPPING_THRESHOLD_USD)}), Canada &amp; Mexico, Europe and worldwide — rates shown at checkout.</li>
              <li><strong className="text-white">Payment:</strong> check out on the site, or for custom wholesale orders we send an itemised quote and payment details directly.</li>
              <li><strong className="text-white">Repeat orders:</strong> tell us your games and budget once and we&apos;ll offer you new stock and releases first.</li>
              <li><strong className="text-white">Problems:</strong> damaged or incorrect items are covered by our <Link href="/returns" className="text-accent hover:underline">returns policy</Link>.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Calculator */}
      <section className="mb-14">
        <ProfitCalculator belowMarketPct={avgMargin} minOrder={LOT_MIN_USD} />
        <p className="text-muted text-sm mt-3">
          Prefer ready-made lots? See them on the <Link href="/deals" className="text-accent hover:underline">Bulk Deals</Link> page.
        </p>
      </section>

      {/* How it works */}
      <h2 className="text-2xl font-bold text-white mb-4">How it works</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-14">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="card p-5 relative">
            <span className="absolute top-4 right-4 text-4xl font-black text-white/5">{i + 1}</span>
            <Icon className="w-6 h-6 text-accent mb-3" />
            <p className="text-white font-bold">{i + 1}. {title}</p>
            <p className="text-muted text-sm mt-1">{text}</p>
          </div>
        ))}
      </div>

      {/* FAQ + Apply */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2">
          <h2 className="text-2xl font-bold text-white mb-4">Business FAQ</h2>
          <div className="space-y-3">
            {faqs.map(f => (
              <details key={f.q} className="card p-4 group">
                <summary className="text-white font-semibold cursor-pointer list-none flex justify-between gap-3">
                  {f.q}<span className="text-accent group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="text-muted text-sm mt-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
        <section id="apply" className="lg:col-span-3 scroll-mt-24">
          <h2 className="text-2xl font-bold text-white mb-1">Apply for wholesale pricing</h2>
          <p className="text-muted mb-4">Tell us about your business and budget — we&apos;ll send options and a quote, usually within 2 hours.</p>
          <B2BForm />
        </section>
      </div>
    </div>
  );
}
