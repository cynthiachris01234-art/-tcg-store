import { redirect } from 'next/navigation';

// Bachs returns the customer here and appends ?checkout_id=. This page only
// forwards that onto the normal success page, which confirms the payment.
export default async function BachsReturnPage(
  props: {
    params: Promise<{ orderId: string }>;
    searchParams: Promise<{ checkout_id?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const q = new URLSearchParams({ order: params.orderId, method: 'bachs' });
  if (searchParams.checkout_id) q.set('checkout_id', searchParams.checkout_id);
  redirect(`/checkout/success?${q.toString()}`);
}
