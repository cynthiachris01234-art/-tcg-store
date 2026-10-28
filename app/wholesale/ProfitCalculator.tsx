'use client';

import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

// Budget-based estimate: what a wholesale order could resell for after fees.
// `belowMarketPct` is how far our wholesale prices sit below market value today.
export function ProfitCalculator({ belowMarketPct, minOrder }: { belowMarketPct: number; minOrder: number }) {
  const [budget, setBudget] = useState(Math.max(minOrder, 5000));
  const [fee, setFee] = useState(13);          // typical marketplace + payment fees
  const [sellAt, setSellAt] = useState(95);    // % of market price they expect to sell at

  const r = useMemo(() => {
    const market = budget / (1 - belowMarketPct / 100);   // market value of what the budget buys
    const revenue = market * (sellAt / 100);
    const fees = revenue * (fee / 100);
    const profit = revenue - fees - budget;
    return { market, revenue, fees, profit, roi: budget > 0 ? (profit / budget) * 100 : 0 };
  }, [budget, fee, sellAt, belowMarketPct]);

  const input = 'w-full bg-bg border border-bg-border rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-accent';

  return (
    <div className="card p-6">
      <h3 className="text-white font-bold text-lg flex items-center gap-2 mb-4"><Calculator className="w-5 h-5 text-accent" /> Profit calculator</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        <div>
          <label className="block text-muted text-xs mb-1.5" htmlFor="calc-budget">Your wholesale budget ($)</label>
          <input id="calc-budget" type="number" min={minOrder} step={500} value={budget}
            onChange={e => setBudget(Math.max(0, Number(e.target.value) || 0))} className={input} />
        </div>
        <div>
          <label className="block text-muted text-xs mb-1.5">You sell at (% of market price): <span className="text-white">{sellAt}%</span></label>
          <input type="range" min={70} max={110} value={sellAt} onChange={e => setSellAt(+e.target.value)} className="w-full accent-[#c8962a]" />
        </div>
        <div>
          <label className="block text-muted text-xs mb-1.5">Selling fees (marketplace + payment): <span className="text-white">{fee}%</span></label>
          <input type="range" min={0} max={25} value={fee} onChange={e => setFee(+e.target.value)} className="w-full accent-[#c8962a]" />
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { k: 'Market value of stock', v: usd(r.market), c: 'text-white' },
          { k: 'Est. sales', v: usd(r.revenue), c: 'text-white' },
          { k: 'Est. fees', v: `−${usd(r.fees)}`, c: 'text-muted' },
          { k: 'Est. profit', v: `${r.profit >= 0 ? '+' : '−'}${usd(Math.abs(r.profit))} (${Math.round(r.roi)}%)`, c: r.profit >= 0 ? 'text-green-400' : 'text-red-400' },
        ].map(s => (
          <div key={s.k} className="rounded-xl bg-bg border border-bg-border p-3">
            <p className="text-muted text-xs">{s.k}</p>
            <p className={`font-bold text-lg ${s.c}`}>{s.v}</p>
          </div>
        ))}
      </div>
      <p className="text-muted text-[11px] mt-3">
        Estimate only. Assumes our wholesale prices are about {belowMarketPct}% below today&apos;s market value (the current average).
        Prices move, and shipping to your buyers isn&apos;t included.
        {budget > 0 && budget < minOrder ? ` Wholesale orders start at ${usd(minOrder)}.` : ''}
      </p>
    </div>
  );
}
