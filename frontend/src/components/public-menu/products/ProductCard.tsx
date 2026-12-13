'use client';

import { Plus, Pizza, ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { PublicProduct } from '@/types/public-menu';

interface ProductCardProps {
  product: PublicProduct;
  canOrder: boolean;
  onSelect: (product: PublicProduct) => void;
}

export function ProductCard({ product, canOrder, onSelect }: ProductCardProps) {
  const hasCustomization =
    product.variations.length > 0 || product.options.length > 0 || product.supportsHalfAndHalf;
  const orderable = product.available && canOrder;

  return (
    <article
      className={cn(
        'flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-white shadow-card transition',
        product.available ? 'hover:border-brand-300' : 'opacity-75',
      )}
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-sm font-semibold text-ink">{product.name}</h3>
            {product.supportsHalfAndHalf && (
              <Badge tone="brand" className="text-[10px]">
                <Pizza className="mr-1 h-3 w-3" />
                Meio a meio
              </Badge>
            )}
            {!product.available && (
              <Badge tone="danger" className="text-[10px]">
                Indisponível
              </Badge>
            )}
          </div>

          {product.description && (
            <p className="mt-1 whitespace-pre-line break-words text-xs text-ink-muted">{product.description}</p>
          )}

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-base font-bold text-brand-700">
              {formatCurrency(product.salePrice)}
            </span>
            {product.variations.length > 0 && (
              <span className="text-[11px] text-ink-subtle">
                {product.variations.length} tamanho{product.variations.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        <div className="relative h-48 w-full shrink-0 overflow-hidden rounded-lg border border-line bg-surface-muted">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-ink-subtle">
              <ImageOff className="h-6 w-6" />
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-line bg-surface-subtle px-4 py-2.5 flex items-center justify-between">
        <span className="text-[11px] text-ink-muted">
          {!product.available
            ? 'Esgotado no momento'
            : hasCustomization
              ? 'Personalizável'
              : 'Pronto para pedir'}
        </span>
        <Button
          type="button"
          size="sm"
          disabled={!orderable}
          onClick={() => onSelect(product)}
          icon={<Plus className="h-3.5 w-3.5" />}
        >
          {!product.available ? 'Indisponível' : hasCustomization ? 'Escolher' : 'Adicionar'}
        </Button>
      </div>
    </article>
  );
}
