import { redirect } from 'next/navigation';

// Bold returns the customer here and appends ?bold-order-id=&bold-tx-status=.
// This page only forwards that onto the success page, which confirms the sale.
export default function BoldReturnPage({
  params,
}: {
  params: { orderId: string };
}) {
  const q = new URLSearchParams({ order: params.orderId, method: 'bold' });
  redirect(`/checkout/success?${q.toString()}`);
}
