'use client';

import { Minus, Plus, Trash2, Pencil, AlertTriangle, ShoppingBag } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/format';
import type { OrderType, PublicCartItem, PublicCompanyInfo, PublicQuoteResponse } from '@/types/public-menu';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  company: PublicCompanyInfo;
  orderType: OrderType;
  items: PublicCartItem[];
  quote: PublicQuoteResponse | null;
  quoteLoading: boolean;
  quoteError: string | null;
  deliveryFeePending: boolean;
  acceptingOrders: boolean;
  onQuantityChange: (cartItemId: string, qty: number) => void;
  onEditItem: (item: PublicCartItem) => void;
  onRemoveItem: (cartItemId: string) => void;
  onClearCart: () => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  company,
  orderType,
  items,
  quote,
  quoteLoading,
  quoteError,
  deliveryFeePending,
  acceptingOrders,
  onQuantityChange,
  onEditItem,
  onRemoveItem,
  onClearCart,
  onProceedToCheckout,
}: CartDrawerProps) {
  const hasUnavailable = items.some((i) => !i.available);
  const minOrder = Number(company.minimumOrderAmount) || 0;
  const subtotalNum = quote
    ? Number(quote.subtotal) + Number(quote.additionsTotal)
    : items.reduce((a, i) => a + (Number(i.estimatedTotal) || 0), 0);
  const meetsMin = quote ? quote.meetsMinimumOrder : subtotalNum >= minOrder;
  const deliveryFee = quote ? Number(quote.deliveryFee) : deliveryFeePending ? 0 : orderType === 'DELIVERY' ? Number(company.deliveryFee) || 0 : 0;
  const total = quote ? Number(quote.total) : subtotalNum + deliveryFee;

  const canCheckout =
    items.length > 0 && !hasUnavailable && meetsMin && acceptingOrders && !quoteLoading && !quoteError;

  return (
    <Drawer open={open} onClose={onClose} title="Sua sacola">
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <ShoppingBag className="h-10 w-10 text-ink-subtle" />
          <p className="mt-3 text-sm font-medium text-ink">Sua sacola está vazia</p>
          <p className="mt-1 text-xs text-ink-muted">
            Escolha produtos no cardápio para começar seu pedido.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {hasUnavailable && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <span>
                Um ou mais itens da sua sacola ficaram indisponíveis. Remova-os para continuar.
              </span>
            </div>
          )}

          {quoteError && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{quoteError}</span>
            </div>
          )}

          <ul className="divide-y divide-line rounded-lg border border-line bg-white">
            {items.map((item, idx) => {
              const quotedLine = quote?.items[idx];
              const displayTotal = quotedLine ? quotedLine.lineTotal : item.estimatedTotal;
              return (
                <li key={item.cartItemId} className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {item.name}
                        {!item.available && (
                          <span className="ml-2 text-xs font-medium text-danger">(Indisponível)</span>
                        )}
                      </p>
                      {item.customizationSummary.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-xs text-ink-muted">
                          {item.customizationSummary.map((line, i) => (
                            <li key={i}>• {line}</li>
                          ))}
                        </ul>
                      )}
                      {item.notes && (
                        <p className="mt-1 text-xs italic text-ink-muted">Obs: {item.notes}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-ink">
                      {formatCurrency(displayTotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center rounded-md border border-line bg-surface-subtle">
                      <button
                        type="button"
                        onClick={() => onQuantityChange(item.cartItemId, item.quantity - 1)}
                        className="p-1.5 text-ink-muted hover:text-ink"
                        aria-label="Diminuir"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.75rem] text-center text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuantityChange(item.cartItemId, item.quantity + 1)}
                        className="p-1.5 text-ink-muted hover:text-ink"
                        aria-label="Aumentar"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"
                      >
                        <Pencil className="h-3 w-3" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartItemId)}
                        className="inline-flex items-center gap-1 text-xs text-danger hover:underline"
                      >
                        <Trash2 className="h-3 w-3" /> Remover
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 rounded-lg border border-line bg-surface-subtle p-3.5 text-sm">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotalNum)}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>Taxa de entrega ({orderType === 'DELIVERY' ? 'Entrega' : 'Retirada'})</span>
              <span>{deliveryFeePending ? 'Definida no checkout' : deliveryFee === 0 ? 'Grátis' : formatCurrency(deliveryFee)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
              <span>Total estimado</span>
              <span>{quoteLoading ? 'Calculando...' : formatCurrency(total)}</span>
            </div>
          </div>

          {!meetsMin && minOrder > 0 && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Pedido mínimo de {formatCurrency(minOrder)}. Adicione mais{' '}
              <strong>{formatCurrency(Math.max(0, minOrder - subtotalNum))}</strong> para continuar.
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              disabled={!canCheckout}
              onClick={onProceedToCheckout}
              className="w-full"
            >
              Finalizar pedido · {formatCurrency(total)}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClearCart}>
              Limpar sacola
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
