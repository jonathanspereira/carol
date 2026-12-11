'use client';

import { useEffect, useMemo, useState } from 'react';
import { Truck, Store, CreditCard, Banknote, QrCode, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
import type {
  OrderType,
  PaymentMethod,
  PublicCartItem,
  PublicCompanyInfo,
  PublicCreateOrderPayload,
  PublicQuoteResponse,
} from '@/types/public-menu';
import { toOrderPayloadItems } from '@/hooks/usePublicCart';

const PAYMENT_META: Record<PaymentMethod, { label: string; hint: string; icon: typeof QrCode }> = {
  PIX: { label: 'PIX', hint: 'Pagamento confirmado separadamente pelo estabelecimento.', icon: QrCode },
  CASH: { label: 'Dinheiro', hint: 'Pague na entrega ou retirada.', icon: Banknote },
  DEBIT_CARD: { label: 'Cartão de Débito', hint: 'Maquininha na entrega ou retirada.', icon: CreditCard },
  CREDIT_CARD: { label: 'Cartão de Crédito', hint: 'Maquininha na entrega ou retirada.', icon: CreditCard },
};

interface CheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  company: PublicCompanyInfo;
  orderType: OrderType;
  onOrderTypeChange: (t: OrderType) => void;
  items: PublicCartItem[];
  quote: PublicQuoteResponse | null;
  submitting: boolean;
  submitError: string | null;
  onSubmitOrder: (payload: PublicCreateOrderPayload) => Promise<void>;
  /** controlled neighborhood for per-area delivery quoting */
  neighborhoodValue?: string;
  onNeighborhoodChange?: (v: string) => void;
  couponCode: string;
  onCouponChange: (value: string) => void;
  quoteError: string | null;
  quoteLoading: boolean;
}

export function CheckoutDrawer({
  open,
  onClose,
  company,
  orderType,
  onOrderTypeChange,
  items,
  quote,
  submitting,
  submitError,
  onSubmitOrder,
  neighborhoodValue,
  onNeighborhoodChange,
  couponCode,
  onCouponChange,
  quoteError,
  quoteLoading,
}: CheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhoodInternal, setNeighborhoodInternal] = useState('');
  const neighborhood = neighborhoodValue ?? neighborhoodInternal;
  const setNeighborhood = (v: string) => { if (onNeighborhoodChange) onNeighborhoodChange(v); else setNeighborhoodInternal(v); };
  const [complement, setComplement] = useState('');
  const [reference, setReference] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    company.acceptedPaymentMethods[0] ?? 'PIX',
  );
  const [needsChange, setNeedsChange] = useState(false);
  const [changeFor, setChangeFor] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Stable idempotency key per cart snapshot / checkout attempt
  const cartFingerprint = useMemo(
    () =>
      JSON.stringify(
        items.map((i) => ({
          id: i.cartItemId,
          q: i.quantity,
          u: i.estimatedTotal,
        })),
      ),
    [items],
  );
  const [idempotencyKey, setIdempotencyKey] = useState('');
  useEffect(() => {
    if (open) {
      setIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pub-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      );
    }
  }, [open, cartFingerprint]);

  useEffect(() => {
    if (!company.acceptedPaymentMethods.includes(paymentMethod) && company.acceptedPaymentMethods.length > 0) {
      setPaymentMethod(company.acceptedPaymentMethods[0]);
    }
  }, [company.acceptedPaymentMethods, paymentMethod]);

  const total = quote
    ? Number(quote.total)
    : items.reduce((a, i) => a + (Number(i.estimatedTotal) || 0), 0) +
      (orderType === 'DELIVERY' && !(company.deliveryCondominiums.length > 0 && !neighborhood.trim()) ? Number(company.deliveryFee) || 0 : 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (customerName.trim().length < 2) {
      setValidationError('Informe seu nome completo.');
      return;
    }
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 8) {
      setValidationError('Informe um telefone/WhatsApp válido.');
      return;
    }
    if (orderType === 'DELIVERY') {
      if (neighborhood.trim().length < 2 || number.trim().length < 1) {
        setValidationError('Selecione o condomínio e informe sua unidade.');
        return;
      }
    }

    let changeAmount: number | undefined;
    if (paymentMethod === 'CASH' && needsChange) {
      const parsed = Number(changeFor);
      if (!Number.isFinite(parsed) || parsed < total) {
        setValidationError(`O valor para troco deve ser pelo menos ${formatCurrency(total)}.`);
        return;
      }
      changeAmount = parsed;
    }

    await onSubmitOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim() || undefined,
      orderType,
      ...(orderType === 'DELIVERY'
        ? {
            deliveryAddress: {
              street: 'Condomínio',
              number: number.trim(),
              neighborhood: neighborhood.trim(),
              complement: complement.trim() || undefined,
              reference: reference.trim() || undefined,
            },
            deliveryInstructions: deliveryInstructions.trim() || undefined,
          }
        : {}),
      paymentMethod,
      ...(changeAmount !== undefined ? { changeFor: changeAmount } : {}),
      notes: notes.trim() || undefined,
      couponCode: couponCode.trim() || undefined,
      idempotencyKey,
      items: toOrderPayloadItems(items),
    });
  };

  return (
    <Drawer open={open} onClose={onClose} title="Finalizar pedido">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Fulfillment choice */}
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Como deseja receber?
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {company.deliveryEnabled && (
              <button
                type="button"
                onClick={() => onOrderTypeChange('DELIVERY')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition',
                  orderType === 'DELIVERY'
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-line bg-white text-ink hover:bg-surface-muted',
                )}
              >
                <Truck className="h-4 w-4" />
                Entrega
              </button>
            )}
            {company.pickupEnabled && (
              <button
                type="button"
                onClick={() => onOrderTypeChange('PICKUP')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition',
                  orderType === 'PICKUP'
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-line bg-white text-ink hover:bg-surface-muted',
                )}
              >
                <Store className="h-4 w-4" />
                Retirada
              </button>
            )}
          </div>
          {orderType === 'PICKUP' && company.address && (
            <p className="rounded-md bg-surface-muted px-3 py-2 text-xs text-ink-muted">
              Retirar em: <strong className="text-ink">{company.address}</strong>
            </p>
          )}
        </section>

        {/* Customer Info */}
        <section className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Seus dados</h4>
          <Input
            label="Nome completo *"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Seu nome"
            required
          />
          <Input
            label="WhatsApp / Telefone *"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="(81) 99999-9999"
            required
          />
          <Input
            label="E-mail (opcional)"
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />
        </section>

        {/* Delivery Address */}
        {orderType === 'DELIVERY' && (
          <section className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Endereço de entrega
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2 space-y-1">
                <label htmlFor="delivery-condominium" className="text-sm font-medium text-ink">Condomínio *</label>
                <select id="delivery-condominium" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} required className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm text-ink">
                  <option value="">Selecione seu condomínio</option>
                  {company.deliveryCondominiums.map((condominium) => <option key={condominium} value={condominium}>{condominium}</option>)}
                </select>
                {company.deliveryCondominiums.length === 0 && <p className="text-xs text-danger">Nenhum condomínio cadastrado. Entre em contato com a loja.</p>}
              </div>
              <Input label="Unidade (apartamento ou casa) *" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="Ex.: Bloco B, apto 204" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Bloco / complemento"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                placeholder="Torre, bloco..."
              />
              <Input
                label="Ponto de referência"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Próximo a..."
              />
            </div>
            <Input
              label="Instruções de entrega"
              value={deliveryInstructions}
              onChange={(e) => setDeliveryInstructions(e.target.value)}
              placeholder="Ex: tocar campainha, deixar na portaria"
            />
          </section>
        )}

        {/* Coupon */}
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Cupom</h4>
          <Input label="Código do cupom (opcional)" value={couponCode} onChange={(e) => onCouponChange(e.target.value.toUpperCase())} placeholder="EXEMPLO10" />
          {quoteLoading && <p className="text-xs text-ink-muted">Atualizando valor do cupom…</p>}
          {quoteError && <p role="alert" className="text-xs text-danger">{quoteError}</p>}
        </section>

        {/* Payment Method */}
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Forma de pagamento
          </h4>
          <div className="space-y-2">
            {company.acceptedPaymentMethods.map((method) => {
              const meta = PAYMENT_META[method];
              const Icon = meta.icon;
              const active = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition',
                    active
                      ? 'border-brand-600 bg-brand-50'
                      : 'border-line bg-white hover:bg-surface-muted',
                  )}
                >
                  <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', active ? 'text-brand-700' : 'text-ink-muted')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{meta.label}</p>
                    <p className="text-xs text-ink-muted">{meta.hint}</p>
                  </div>
                  {active && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
                </button>
              );
            })}
          </div>

          {paymentMethod === 'PIX' && (
            <p className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
              Ao enviar o pedido, o pagamento via PIX ficará com status{' '}
              <strong>Aguardando pagamento</strong> até a confirmação pelo estabelecimento.
            </p>
          )}

          {paymentMethod === 'CASH' && (
            <div className="space-y-2 rounded-lg border border-line bg-surface-subtle p-3">
              <label className="flex items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={needsChange}
                  onChange={(e) => setNeedsChange(e.target.checked)}
                  className="h-4 w-4 accent-brand-600"
                />
                Preciso de troco
              </label>
              {needsChange && (
                <Input
                  label="Troco para quanto? (R$)"
                  type="number"
                  step="0.01"
                  min={total}
                  value={changeFor}
                  onChange={(e) => setChangeFor(e.target.value)}
                  placeholder={total.toFixed(2)}
                />
              )}
            </div>
          )}
        </section>

        <Textarea
          label="Observações gerais do pedido (opcional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Alguma observação adicional?"
          maxLength={400}
        />

        {/* Final Summary */}
        <section className="space-y-2 rounded-lg border border-line bg-surface-subtle p-3.5 text-sm">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Resumo final
          </h4>
          <ul className="space-y-1 border-b border-line pb-2 text-xs">
            {items.map((it, idx) => (
              <li key={it.cartItemId} className="flex justify-between gap-2">
                <span className="truncate text-ink-muted">
                  {it.quantity}× {it.name}
                </span>
                <span className="font-medium text-ink">
                  {formatCurrency(quote?.items[idx]?.lineTotal ?? it.estimatedTotal)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between text-xs text-ink-muted">
            <span>Subtotal</span>
            <span>
              {formatCurrency(
                quote
                  ? Number(quote.subtotal) + Number(quote.additionsTotal)
                  : items.reduce((a, i) => a + (Number(i.estimatedTotal) || 0), 0),
              )}
            </span>
          </div>
          {quote && Number(quote.discountTotal) > 0 && <div className="flex justify-between text-xs text-emerald-700"><span>Desconto do cupom</span><span>- {formatCurrency(quote.discountTotal)}</span></div>}
          <div className="flex justify-between text-xs text-ink-muted">
            <span>Taxa de entrega</span>
            <span>
              {formatCurrency(
                quote ? quote.deliveryFee : orderType === 'DELIVERY' && company.deliveryCondominiums.length > 0 && !neighborhood.trim() ? 0 : orderType === 'DELIVERY' ? company.deliveryFee : 0,
              )}
            </span>
            {!quote && orderType === 'DELIVERY' && company.deliveryCondominiums.length > 0 && !neighborhood.trim() && <span className="text-xs text-ink-muted">Selecione o condomínio para calcular a taxa.</span>}
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
            <span>Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
        </section>

        {(validationError || submitError) && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <span>{validationError ?? submitError}</span>
          </div>
        )}

        <Button type="submit" loading={submitting} disabled={quoteLoading || !!quoteError} className="w-full" size="lg">
          Confirmar pedido · {formatCurrency(total)}
        </Button>
      </form>
    </Drawer>
  );
}
