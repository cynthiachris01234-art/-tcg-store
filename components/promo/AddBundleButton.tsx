'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Check } from 'lucide-react';
import type { Product } from '@/types';
import { useCart } from '@/lib/cart';

// Adds every product in a ready-made bundle to the cart, then opens the cart.
export function AddBundleButton({ products, label = 'Add bundle to cart' }: { products: Product[]; label?: string }) {
  const { addItem } = useCart();
  const router = useRouter();
  const [done, setDone] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        products.forEach(p => addItem(p, 1));
        setDone(true);
        setTimeout(() => router.push('/cart'), 400);
      }}
      className="w-full btn-primary flex items-center justify-center gap-2 py-3 font-bold"
    >
      {done ? <><Check className="w-4 h-4" /> Added — opening cart…</> : <><ShoppingCart className="w-4 h-4" /> {label}</>}
    </button>
  );
}
