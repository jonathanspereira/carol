'use client';

import { Layers, Plus, ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { PublicCombo } from '@/types/public-menu';

interface ComboCardProps {
  combo: PublicCombo;
  canOrder: boolean;
  onSelect: (combo: PublicCombo) => void;
}

export function ComboCard({ combo, canOrder, onSelect }: ComboCardProps) {
  const discount = Number(combo.discount) || 0;
  const orderable = combo.available && canOrder;

  return (
    <article
      className={cn(
        'flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-white shadow-card transition',
        combo.available ? 'hover:border-brand-300' : 'opacity-75',
      )}
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand" className="text-[10px]">
              <Layers className="mr-1 h-3 w-3" />
              Combo
            </Badge>
            {discount > 0 && (
              <Badge tone="success" className="text-[10px]">
                Economize {formatCurrency(discount)}
              </Badge>
            )}
            {!combo.available && (
              <Badge tone="danger" className="text-[10px]">
                Indisponível
              </Badge>
            )}
          </div>

          <h3 className="mt-1.5 text-sm font-semibold text-ink">{combo.name}</h3>
          {combo.description && (
            <p className="mt-1 whitespace-pre-line break-words text-xs text-ink-muted">{combo.description}</p>
          )}

          <ul className="mt-2 space-y-0.5 text-xs text-ink-muted">
            {combo.items.map((it) => (
              <li key={it.id} className="truncate">
                • {it.quantity}× {it.product.name}
                {it.optional && <span className="ml-1 text-[10px] text-ink-subtle">(opcional)</span>}
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-base font-bold text-brand-700">
              {formatCurrency(combo.comboPrice)}
            </span>
            {discount > 0 && (
              <span className="text-xs text-ink-subtle line-through">
                {formatCurrency(combo.individualTotal)}
              </span>
            )}
          </div>
        </div>

        <div className="relative h-48 w-full shrink-0 overflow-hidden rounded-lg border border-line bg-surface-muted">
          {combo.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={combo.imageUrl}
              alt={combo.name}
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

      <div className="flex items-center justify-between border-t border-line bg-surface-subtle px-4 py-2.5">
        <span className="text-[11px] text-ink-muted">
          {combo.items.some((i) => i.optional) ? 'Inclui itens opcionais' : `${combo.items.length} itens`}
        </span>
        <Button
          type="button"
          size="sm"
          disabled={!orderable}
          onClick={() => onSelect(combo)}
          icon={<Plus className="h-3.5 w-3.5" />}
        >
          {combo.available ? 'Escolher combo' : 'Indisponível'}
        </Button>
      </div>
    </article>
  );
}
