import { redirect } from 'next/navigation';

// Bachs returns the customer here and appends ?checkout_id=. This page only
// forwards that onto the normal success page, which confirms the payment.
export default function BachsReturnPage({
  params,
  searchParams,
}: {
  params: { orderId: string };
  searchParams: { checkout_id?: string };
}) {
  const q = new URLSearchParams({ order: params.orderId, method: 'bachs' });
  if (searchParams.checkout_id) q.set('checkout_id', searchParams.checkout_id);
  redirect(`/checkout/success?${q.toString()}`);
}
