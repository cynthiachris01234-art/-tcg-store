'use client';

import { useEffect, useState } from 'react';
import { CreditCard, ExternalLink, RefreshCw } from 'lucide-react';

interface Txn {
  id: string;
  date: string;
  status: string;
  amount: number;
  currency: string;
  orderId: string;
  transactionId: string | null;
  payerName: string | null;
  payerEmail: string | null;
  panelUrl: string;
}
interface Data {
  configured: boolean;
  panelUrl?: string;
  transactions: Txn[];
  meta?: { count: number; paid: number; received: number };
  error?: string;
}

const fmt = (n: number, cur = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(n);
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function StatusPill({ s }: { s: string }) {
  const c = s === 'Paid' ? 'bg-green-500/15 text-green-400'
    : s === 'Awaiting payment' || s === 'Checkout started' ? 'bg-yellow-500/15 text-yellow-300'
    : 'bg-red-500/15 text-red-400';
  return <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${c}`}>{s}</span>;
}

export function BoldPayments() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);

  async function load(d = days) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/bold?days=${d}`);
      const json = await res.json();
      if (res.status === 401) {
        setData({ configured: false, transactions: [], error: 'Sign in at /admin/login to see Bold history' });
        return;
      }
      setData(json);
    } catch {
      setData({ configured: true, transactions: [], error: 'Could not load Bold payments' });
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = data?.transactions ?? [];
  const panel = data?.panelUrl || 'https://panel.bold.co/panel/online-payments';

  return (
    <section className="card p-5 mb-8 border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-white font-bold text-lg flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-accent" /> Bold transaction history
          </h2>
          <p className="text-muted text-xs mt-1">Card sales from apextcg.shop. Each row opens your Bold panel.</p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <a href={panel} target="_blank" rel="noopener noreferrer"
            className="btn-outline px-3 py-1.5 flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5" /> Open in Bold
          </a>
          <select value={days} onChange={e => { const d = Number(e.target.value); setDays(d); load(d); }}
            className="bg-bg border border-bg-border rounded-lg px-2 py-1.5 text-white">
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>All</option>
          </select>
          <button onClick={() => load()} className="btn-outline px-3 py-1.5 flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {data?.configured === false && !data?.error && (
        <p className="text-muted text-sm mb-3">Bold keys are not set on this environment, so history cannot load.</p>
      )}
      {data?.error && <p className="text-red-400 text-sm mb-3">{data.error}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
        {[
          { label: `Bold sales (${days === 365 ? 'all' : `${days}d`})`, value: fmt(data?.meta?.received ?? 0), sub: `${data?.meta?.paid ?? 0} paid` },
          { label: 'Transactions', value: String(data?.meta?.count ?? 0), sub: 'including checkouts' },
          { label: 'Linked in Bold', value: String(rows.filter(t => t.transactionId).length), sub: 'have a Bold transaction id' },
        ].map(s => (
          <div key={s.label} className="rounded-xl bg-bg border border-bg-border p-3">
            <p className="text-muted text-xs">{s.label}</p>
            <p className="text-white font-bold text-lg">{s.value}</p>
            <p className="text-muted text-[11px]">{s.sub}</p>
          </div>
        ))}
      </div>

      {loading && !data ? (
        <p className="text-muted text-sm py-6 text-center">Loading Bold payments…</p>
      ) : rows.length === 0 ? (
        <p className="text-muted text-sm py-6 text-center">No Bold transactions in this period.</p>
      ) : (
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-muted text-xs text-left border-b border-bg-border">
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Customer</th>
                <th className="py-2 pr-3 font-medium">Order</th>
                <th className="py-2 pr-3 font-medium">Bold transaction</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(t => (
                <tr key={t.id} className="border-b border-bg-border/50">
                  <td className="py-2 pr-3 text-muted whitespace-nowrap">{when(t.date)}</td>
                  <td className="py-2 pr-3">
                    <p className="text-white truncate max-w-[180px]">{t.payerName || '—'}</p>
                    {t.payerEmail && <p className="text-muted text-xs truncate max-w-[180px]">{t.payerEmail}</p>}
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs">
                    <a href={t.panelUrl} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline" title="Find this order in Bold">
                      {t.orderId}
                    </a>
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs">
                    {t.transactionId ? (
                      <a href={t.panelUrl} target="_blank" rel="noopener noreferrer" className="text-white hover:text-accent" title="Open in Bold">
                        {t.transactionId}
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold text-white">{fmt(t.amount, t.currency)}</td>
                  <td className="py-2 pr-3"><StatusPill s={t.status} /></td>
                  <td className="py-2">
                    <a href={t.panelUrl} target="_blank" rel="noopener noreferrer"
                      className="text-muted hover:text-accent" title={t.transactionId ? `Open ${t.transactionId} in Bold` : `Open ${t.orderId} in Bold`}>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
