import Link from 'next/link';
import { MOCK_PRODUCTS } from '@/lib/mock-data';
import { BRAND_META } from '@/lib/brands';
import { FLASH_SALES, MOST_WANTED, MULTI_BUY, FREE_GIFT } from '@/lib/promos';
import { ProductCard } from '@/components/product/ProductCard';
import { SaleCountdown } from '@/components/promo/LivePromo';
import { Flame, TrendingUp, Gift, Layers, Truck } from 'lucide-react';
import type { Product } from '@/types';
import { pageSeo } from '@/lib/seo';

export const revalidate = 300;

export const metadata = pageSeo({
  title: 'Most Wanted Sale — The Most-Demanded Sealed TCG Products, 10% Off',
  description:
    'The most-demanded booster boxes, ETBs and bundles in every game — Pokémon, One Piece, Magic, Lorcana, Riftbound, Yu-Gi-Oh!, Star Wars Unlimited, Digimon and Dragon Ball — 10% off for one week.',
  path: '/most-wanted',
});

const SALE = FLASH_SALES.find(s => s.id === 'most-wanted-2026-10')!;
const nyDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'America/New_York' });

export default function MostWantedPage() {
  const groups = MOST_WANTED.map(g => ({
    brand: g.brand,
    products: g.ids.map(id => MOCK_PRODUCTS.find(p => p.id === id)).filter((p): p is Product => !!p && p.stock_quantity > 0),
  })).filter(g => g.products.length > 0);
  const count = groups.reduce((n, g) => n + g.products.length, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-red-500/40 bg-gradient-to-br from-surface to-bg-card p-8 sm:p-12 mb-10">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at 100% 0%, rgba(239,68,68,0.18) 0%, transparent 55%), radial-gradient(ellipse at 0% 100%, rgba(200,150,42,0.15) 0%, transparent 55%)' }} />
        <div className="relative max-w-3xl">
          <span className="badge bg-red-600 text-white border border-red-400 font-extrabold tracking-wide inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" /> {SALE.title.toUpperCase()}
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight mt-4">
            The most-wanted TCG products — {SALE.percentOff}% off
          </h1>
          <p className="text-muted mt-4 text-base sm:text-lg">
            The best-selling sealed product in every game right now, plus the hottest new drops.
            {' '}{count} products across {groups.length} games, {nyDate(SALE.startsAt)} – {nyDate(SALE.endsAt)}.
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-xl bg-black/30 border border-red-500/40 px-4 py-2 text-white text-sm sm:text-base">
            <SaleCountdown startsAt={SALE.startsAt} endsAt={SALE.endsAt} />
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 text-sm text-muted">
            <span className="flex items-center gap-1.5"><Layers className="w-4 h-4 text-accent" /> Stacks with {MULTI_BUY.label.replace('Multi-buy: ', '')}</span>
            <span className="flex items-center gap-1.5"><Gift className="w-4 h-4 text-green-400" /> Free booster pack over ${FREE_GIFT.thresholdUsd}</span>
            <span className="flex items-center gap-1.5"><Truck className="w-4 h-4 text-accent" /> Ships in 1–2 business days</span>
          </div>
        </div>
      </div>

      {/* One row per game */}
      {groups.map(g => {
        const meta = BRAND_META[g.brand];
        return (
          <section key={g.brand} className="mb-10">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2" style={{ color: meta.primaryColor }}>
                <TrendingUp className="w-5 h-5" /> {meta.name}
              </h2>
              <Link href={`/shop/${g.brand}`} className="text-accent text-sm hover:underline flex-shrink-0">Shop all →</Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {g.products.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        );
      })}

      <p className="text-muted text-xs">
        Products picked from TCGplayer&apos;s current sales rankings for each game. {SALE.percentOff}% off our regular price,
        while stock lasts; the sale price is applied automatically in your cart and at checkout. Prices return to normal when the sale ends.
      </p>
    </div>
  );
}
