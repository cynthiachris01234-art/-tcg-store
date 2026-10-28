/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { Flame, TrendingUp, Clock } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/mock-data';
import { BRAND_META } from '@/lib/brands';
import { LivePrice } from '@/components/promo/LivePromo';
import { ProductCard } from '@/components/product/ProductCard';
import { formatDate } from '@/lib/utils';
import type { Product } from '@/types';

// The trendiest latest drops, ranked by TCGplayer's sales-weighted search
// (checked 2026-10-24). The first one is the big featured display; the rest
// are the hottest recent release of each other game. Update this list as new
// sets drop.
const TRENDING: { id: string; note: string }[] = [
  { id: 'poke-30c-elite-trainer-box-en', note: '#1 most-traded new Pokémon product' },
  { id: 'poke-tcgp-712102',              note: 'Early release — newest Pokémon set' },
  { id: 'mtg-tcgp-692980',               note: '#1 new Magic release' },
  { id: 'lorcana-tcgp-706239',           note: '#1 new Lorcana release' },
  { id: 'op-tcgp-711385',                note: 'Newest One Piece release' },
  { id: 'riftbound-radiance-booster-display', note: '#1 new Riftbound release' },
];

export function TrendingDrops() {
  const items = TRENDING
    .map(t => ({ ...t, p: MOCK_PRODUCTS.find(p => p.id === t.id) }))
    .filter((t): t is { id: string; note: string; p: Product } => !!t.p);
  if (!items.length) return null;
  const [hero, ...rest] = items;
  const meta = BRAND_META[hero.p.brand];
  const savePct = hero.p.market_price_usd > 0 ? Math.round((1 - hero.p.our_price_usd / hero.p.market_price_usd) * 100) : 0;
  const upcoming = hero.p.release_date > new Date().toISOString().slice(0, 10);
  const preOrder = upcoming && !hero.p.early_stock;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-4">
      <div className="flex items-center gap-2 mb-4">
        <Flame className="w-5 h-5 text-red-400" />
        <h2 className="text-2xl font-black text-white">Trending now — the hottest new drops</h2>
      </div>

      {/* Featured display: #1 trending drop */}
      <Link href={`/product/${hero.p.slug}`}
        className="group relative block overflow-hidden rounded-2xl border border-red-500/40 bg-gradient-to-br from-surface to-bg-card mb-6">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse at 80% 50%, ${meta.primaryColor}33 0%, transparent 60%)` }} />
        <div className="relative grid grid-cols-1 md:grid-cols-2 gap-6 p-6 sm:p-10 items-center">
          <div>
            <span className="badge bg-red-600 text-white border border-red-400 font-extrabold tracking-wide inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> #1 TRENDING DROP
            </span>
            <p className="text-xs font-bold uppercase tracking-widest mt-4" style={{ color: meta.primaryColor }}>{meta.name}</p>
            <h3 className="text-3xl sm:text-4xl font-black text-white leading-tight mt-1">{hero.p.set_name}</h3>
            <p className="text-muted mt-2">{hero.note} · {upcoming ? 'official release' : 'released'} {formatDate(hero.p.release_date)}</p>
            <div className="flex items-baseline gap-3 mt-5">
              <LivePrice product={hero.p} className="text-white font-black text-4xl" />
              {savePct > 0 && (
                <span className="text-muted line-through">${hero.p.market_price_usd.toFixed(2)}</span>
              )}
              {savePct > 0 && <span className="badge bg-green-500/20 text-green-300 border border-green-500/30">Save {savePct}%</span>}
            </div>
            <p className="text-sm mt-2">
              {preOrder
                ? <span className="text-accent">Pre-order — ships on release</span>
                : hero.p.stock_quantity > 0
                  ? <span className="text-green-400">{hero.p.stock_quantity <= 5 ? `Only ${hero.p.stock_quantity} left` : 'In stock'} — ships in 1–2 business days</span>
                  : <span className="text-red-400">Sold out</span>}
            </p>
            <span className="inline-flex mt-6 btn-primary px-6 py-3 font-bold group-hover:brightness-110">Shop now →</span>
          </div>
          <div className="relative aspect-square max-h-[420px] mx-auto w-full flex items-center justify-center">
            <img src={hero.p.image_url} alt={hero.p.set_name}
              className="max-h-full max-w-full object-contain drop-shadow-2xl transition-transform duration-500 group-hover:scale-105" />
          </div>
        </div>
      </Link>

      {/* The other games' hottest drops */}
      {rest.length > 0 && (
        <>
          <p className="text-muted text-sm mb-3 flex items-center gap-1.5"><Clock className="w-4 h-4" /> Latest drops trending in every game</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {rest.map(t => <ProductCard key={t.id} product={t.p} />)}
          </div>
        </>
      )}
    </section>
  );
}
