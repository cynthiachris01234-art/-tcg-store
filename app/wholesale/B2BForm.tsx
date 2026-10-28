'use client';

import { useState } from 'react';
import { Send, CheckCircle2, Loader2 } from 'lucide-react';

const TYPES = ['Starting a new business', 'Online reseller (eBay, TCGplayer, Whatnot…)', 'Card shop / retail store', 'Live breaker', 'Distributor', 'Other'];
const STAGES = ['Just getting started', 'Selling for under 1 year', 'Established business'];
const BUDGETS = ['$2,000 – $5,000', '$5,000 – $10,000', '$10,000 – $25,000', '$25,000+'];
const GAMES = ['Pokémon', 'One Piece', 'Magic: The Gathering', 'Disney Lorcana', 'Yu-Gi-Oh!', 'Star Wars Unlimited', 'Riftbound', 'Digimon', 'Dragon Ball'];

export function B2BForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [games, setGames] = useState<string[]>([]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setState('sending');
    const data = { ...Object.fromEntries(new FormData(e.currentTarget).entries()), games };
    try {
      const res = await fetch('/api/b2b', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not send. Please try again.');
      setState('sent');
    } catch (err: any) {
      setError(err.message);
      setState('idle');
    }
  }

  if (state === 'sent') {
    return (
      <div className="card p-8 text-center border-green-500/30 bg-green-500/5">
        <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-3" />
        <p className="text-white font-bold text-lg">Application received!</p>
        <p className="text-muted text-sm mt-1">We&apos;ll contact you within 2 hours with wholesale options for your budget.</p>
      </div>
    );
  }

  const input = 'w-full bg-bg border border-bg-border rounded-xl px-4 py-3 text-white text-sm placeholder:text-muted/50 ' +
    'focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all';
  const label = 'block text-muted text-xs mb-1.5';

  return (
    <form onSubmit={onSubmit} className="card p-6 space-y-4">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className={label} htmlFor="b-name">Your name *</label><input id="b-name" name="name" required maxLength={100} className={input} /></div>
        <div><label className={label} htmlFor="b-business">Business name (if any)</label><input id="b-business" name="business" maxLength={120} className={input} /></div>
        <div><label className={label} htmlFor="b-email">Email *</label><input id="b-email" name="email" type="email" required maxLength={200} className={input} /></div>
        <div><label className={label} htmlFor="b-phone">Phone / WhatsApp</label><input id="b-phone" name="phone" type="tel" maxLength={40} className={input} /></div>
        <div><label className={label} htmlFor="b-country">Country</label><input id="b-country" name="country" maxLength={60} placeholder="United States" className={input} /></div>
        <div>
          <label className={label} htmlFor="b-budget">Starting budget *</label>
          <select id="b-budget" name="budget" required defaultValue="" className={input}>
            <option value="" disabled>Choose a range</option>
            {BUDGETS.map(b => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="b-type">What describes you best?</label>
          <select id="b-type" name="type" defaultValue={TYPES[0]} className={input}>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
        </div>
        <div>
          <label className={label} htmlFor="b-stage">Business stage</label>
          <select id="b-stage" name="stage" defaultValue={STAGES[0]} className={input}>{STAGES.map(t => <option key={t}>{t}</option>)}</select>
        </div>
      </div>
      <div>
        <p className={label}>Games you want to stock</p>
        <div className="flex flex-wrap gap-2">
          {GAMES.map(g => {
            const on = games.includes(g);
            return (
              <button key={g} type="button" onClick={() => setGames(s => on ? s.filter(x => x !== g) : [...s, g])}
                className={`text-xs px-3 py-1.5 rounded-full border transition ${on ? 'bg-accent text-black border-accent font-semibold' : 'border-bg-border text-muted hover:border-white/30'}`}>
                {g}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <label className={label} htmlFor="b-message">Anything else? (sets you want, how you sell, timeline)</label>
        <textarea id="b-message" name="message" rows={4} maxLength={3000} className={input} />
      </div>
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <button type="submit" disabled={state === 'sending'}
        className="w-full btn-primary flex items-center justify-center gap-2 py-3.5 font-bold disabled:opacity-60">
        {state === 'sending' ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : <><Send className="w-4 h-4" /> Apply for wholesale pricing</>}
      </button>
      <p className="text-muted text-[11px] text-center">No commitment — we reply with options and a quote for your budget.</p>
    </form>
  );
}
