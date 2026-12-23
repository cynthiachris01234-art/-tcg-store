import Link from 'next/link';
import { MOCK_PRODUCTS } from '@/lib/mock-data';
import { BRAND_META } from '@/lib/brands';
import { FLASH_SALES, RELEASE_WEEK, FREE_GIFT } from '@/lib/promos';
import { formatDate } from '@/lib/utils';
import { ProductCard } from '@/components/product/ProductCard';
import { SaleCountdown } from '@/components/promo/LivePromo';
import { CalendarClock, Gift, Truck, Zap } from 'lucide-react';
import type { Product } from '@/types';
import { pageSeo } from '@/lib/seo';

export const revalidate = 300;

export const metadata = pageSeo({
  title: 'Release Week — Pre-Order This Week’s New TCG Sets, 10% Off',
  description:
    'New this week: One Piece Extra Booster Heroines Edition Vol.2 (EB05) and Riftbound Radiance. Pre-order now for 10% off — ships on release day.',
  path: '/release-week',
});

const SALE = FLASH_SALES.find(s => s.id === 'release-week-2026-10-30')!;

export default function ReleaseWeekPage() {
  const groups = RELEASE_WEEK.map(g => ({
    ...g,
    products: g.ids.map(id => MOCK_PRODUCTS.find(p => p.id === id))
      .filter((p): p is Product => !!p && (p.is_pre_order || p.stock_quantity > 0)),
  })).filter(g => g.products.length > 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-accent/40 bg-gradient-to-br from-surface to-bg-card p-8 sm:p-12 mb-10">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at 100% 0%, rgba(200,150,42,0.2) 0%, transparent 55%), radial-gradient(ellipse at 0% 100%, rgba(239,68,68,0.15) 0%, transparent 55%)' }} />
        <div className="relative max-w-3xl">
          <span className="badge bg-accent text-black border border-accent font-extrabold tracking-wide inline-flex items-center gap-1">
            <CalendarClock className="w-3.5 h-3.5" /> RELEASE WEEK
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight mt-4">
            New this week — pre-order {SALE.percentOff}% off
          </h1>
          <p className="text-muted mt-4 text-base sm:text-lg">
            {groups.map(g => `${BRAND_META[g.brand].name} ${g.set}`).join(' and ')} drop on {formatDate(groups[0]?.releases ?? SALE.endsAt)}.
            Pre-order before the end of release day to lock in {SALE.percentOff}% off — your order ships as soon as the set lands.
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-xl bg-black/30 border border-accent/40 px-4 py-2 text-white text-sm sm:text-base">
            <Zap className="w-4 h-4 text-accent" /> Pre-order price <SaleCountdown startsAt={SALE.startsAt} endsAt={SALE.endsAt} />
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-6 text-sm text-muted">
            <span className="flex items-center gap-1.5"><Truck className="w-4 h-4 text-accent" /> Ships on release day, tracked &amp; insured</span>
            <span className="flex items-center gap-1.5"><Gift className="w-4 h-4 text-green-400" /> Free booster pack over ${FREE_GIFT.thresholdUsd}</span>
          </div>
        </div>
      </div>

      {/* One section per set */}
      {groups.map(g => {
        const meta = BRAND_META[g.brand];
        return (
          <section key={g.set} className="mb-10">
            <div className="flex items-end justify-between gap-3 mb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: meta.primaryColor }}>{meta.name}</p>
                <h2 className="text-xl sm:text-2xl font-bold text-white">{g.set}</h2>
                <p className="text-muted text-sm">Releases {formatDate(g.releases)}</p>
              </div>
              <Link href={`/shop/${g.brand}`} className="text-accent text-sm hover:underline flex-shrink-0">Shop all →</Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {g.products.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        );
      })}

      <p className="text-muted text-xs">
        {SALE.percentOff}% off our regular price on pre-orders placed before the end of release day (New York time), applied
        automatically in your cart and at checkout. Pre-orders ship when the set releases. Want a bigger allocation for your
        store? See <Link href="/wholesale" className="text-accent hover:underline">B2B / Wholesale</Link>.
      </p>
    </div>
  );
}
