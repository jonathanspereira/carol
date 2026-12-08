'use client';

import { ShoppingBag } from 'lucide-react';
import { formatCurrency } from '@/lib/format';

interface FloatingCartButtonProps {
  itemCount: number;
  subtotal: number | string;
  onClick: () => void;
}

export function FloatingCartButton({ itemCount, subtotal, onClick }: FloatingCartButtonProps) {
  if (itemCount <= 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 pointer-events-none">
      <button
        type="button"
        onClick={onClick}
        className="pointer-events-auto flex w-full max-w-md items-center justify-between rounded-full bg-brand-600 px-5 py-3.5 text-white shadow-pop transition hover:bg-brand-700 focus-ring"
      >
        <span className="flex items-center gap-2.5 text-sm font-semibold">
          <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-bold">
            {itemCount}
          </span>
          Ver sacola
        </span>
        <span className="text-sm font-bold">{formatCurrency(subtotal)}</span>
      </button>
    </div>
  );
}
