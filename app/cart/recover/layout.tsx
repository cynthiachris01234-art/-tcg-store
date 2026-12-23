import type { Metadata } from 'next';
import { pageSeo } from '@/lib/seo';

export const metadata: Metadata = pageSeo({
  title: 'Restore Cart',
  path: '/cart/recover',
  index: false,
});

export default function CartRecoverLayout({ children }: { children: React.ReactNode }) {
  return children;
}
