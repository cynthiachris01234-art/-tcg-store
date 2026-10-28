import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { BOLD_PANEL_URL, boldConfigured, boldPaymentId } from '@/lib/bold';

export const dynamic = 'force-dynamic';

function isBoldOrder(o: any) {
  const c = o.customer ?? {};
  return o.payment_method === 'bold' || c.payment_method === 'bold' || c.bold_transaction || c.bold_order;
}

// GET /api/admin/bold?days=30 — Bold card sales for the admin dashboard.
// Bold does not offer a transaction-list API, so this reads the store's own
// orders and attaches the Bold transaction id saved when the sale was confirmed.
export async function GET(req: NextRequest) {
  try {
    if (!boldConfigured()) return NextResponse.json({ configured: false, transactions: [], panelUrl: BOLD_PANEL_URL });
    const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get('days') ?? 30), 1), 365);
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key || key.includes('placeholder')) {
      return NextResponse.json({ configured: true, transactions: [], panelUrl: BOLD_PANEL_URL, error: 'Order database is not connected' });
    }
    const supabase = createClient(url, key);

    const base = () => supabase.from('store_orders')
      .select('id,created_at,status,total_usd,customer,payment_method')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(500);
    const first = await base();
    let data: any[] | null = first.data ?? null;
    let error: { message?: string } | null = first.error;
    if (error && /payment_method/i.test(error.message ?? '')) {
      const retry = await supabase.from('store_orders')
        .select('id,created_at,status,total_usd,customer')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(500);
      data = retry.data ?? null;
      error = retry.error;
    }
    if (error) throw error;

    const rows = (data ?? []).filter(isBoldOrder);
    const missing = rows.filter((o: any) => o.status === 'paid' && !(o.customer ?? {}).bold_transaction).slice(0, 8);
    await Promise.all(missing.map(async (o: any) => {
      const transactionId = await boldPaymentId(o.id);
      if (!transactionId) return;
      o.customer = { ...(o.customer ?? {}), bold_transaction: transactionId };
      await supabase.from('store_orders').update({ customer: o.customer }).eq('id', o.id).then(() => {}, () => {});
    }));

    const transactions = rows.map((o: any) => {
      const c = o.customer ?? {};
      const amount = Number(c.amount_paid_usd ?? o.total_usd ?? 0);
      const status = o.status === 'paid' ? 'Paid'
        : o.status === 'checkout_started' ? 'Checkout started'
        : o.status === 'awaiting_payment' ? 'Awaiting payment'
        : String(o.status || 'Unknown');
      return {
        id: o.id,
        date: o.created_at,
        status,
        amount,
        currency: 'USD',
        orderId: o.id,
        transactionId: c.bold_transaction ? String(c.bold_transaction) : null,
        payerName: c.name || null,
        payerEmail: c.email || null,
        panelUrl: BOLD_PANEL_URL,
      };
    });

    const paid = transactions.filter(t => t.status === 'Paid');
    return NextResponse.json({
      configured: true,
      days,
      panelUrl: BOLD_PANEL_URL,
      transactions,
      meta: {
        count: transactions.length,
        paid: paid.length,
        received: +paid.reduce((s, t) => s + t.amount, 0).toFixed(2),
      },
    });
  } catch (err: any) {
    console.error('Admin Bold error:', err?.message ?? err);
    return NextResponse.json({ configured: boldConfigured(), transactions: [], panelUrl: BOLD_PANEL_URL, error: 'Could not load Bold payments' }, { status: 500 });
  }
}
