import type { Metadata } from 'next';
import { pageSeo } from '@/lib/seo';

export const metadata: Metadata = pageSeo({
  title: 'Cart',
  path: '/cart',
  index: false,
});

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children;
}
