'use client';

import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Pizza, AlertCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Textarea } from '@/components/ui/Textarea';
import { formatCurrency } from '@/lib/format';
import { publicMenuApi } from '@/services/public-menu';
import { cn } from '@/lib/cn';
import type {
  HalfAndHalfFlavor,
  OrderType,
  PublicCartItem,
  PublicCombo,
  PublicOrderItemPayload,
  PublicProduct,
  PublicProductOption,
  SelectedOptionInput,
} from '@/types/public-menu';

interface ProductCustomizationModalProps {
  slug: string;
  orderType: OrderType;
  product: PublicProduct | null;
  combo: PublicCombo | null;
  editingItem?: PublicCartItem | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (item: PublicCartItem, editingCartItemId?: string) => void;
}

export function ProductCustomizationModal({
  slug,
  orderType,
  product,
  combo,
  editingItem,
  open,
  onClose,
  onConfirm,
}: ProductCustomizationModalProps) {
  const [variationId, setVariationId] = useState<string>('');
  const [halfAndHalf, setHalfAndHalf] = useState(false);
  const [secondFlavorId, setSecondFlavorId] = useState('');
  const [flavors, setFlavors] = useState<HalfAndHalfFlavor[]>([]);
  const [selectedValues, setSelectedValues] = useState<Record<string, string[]>>({});
  const [toggleQuantities, setToggleQuantities] = useState<Record<string, number>>({});
  const [comboOptionalIds, setComboOptionalIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [serverLineTotal, setServerLineTotal] = useState<string | null>(null);
  const [serverUnitPrice, setServerUnitPrice] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Initialize state when product/combo/editingItem opens
  useEffect(() => {
    if (!open) return;
    setQuoteError(null);
    setServerLineTotal(null);
    setServerUnitPrice(null);

    if (editingItem) {
      setVariationId(editingItem.variationId ?? '');
      setHalfAndHalf(!!editingItem.halfAndHalf);
      setSecondFlavorId(editingItem.secondFlavorProductId ?? '');
      setNotes(editingItem.notes ?? '');
      setQuantity(editingItem.quantity);
      setComboOptionalIds(editingItem.comboSelectedProductIds ?? []);

      const vals: Record<string, string[]> = {};
      const qtys: Record<string, number> = {};
      for (const sel of editingItem.selectedOptions ?? []) {
        if (sel.values?.length) vals[sel.optionId] = sel.values;
        if (sel.quantity) qtys[sel.optionId] = sel.quantity;
      }
      setSelectedValues(vals);
      setToggleQuantities(qtys);
    } else {
      setVariationId(product?.variations[0]?.id ?? '');
      setHalfAndHalf(false);
      setSecondFlavorId('');
      setSelectedValues({});
      setToggleQuantities({});
      setComboOptionalIds([]);
      setNotes('');
      setQuantity(1);
    }
  }, [open, product, combo, editingItem]);

  // Fetch half-and-half candidate flavors when applicable
  useEffect(() => {
    if (!open || !product || !product.supportsHalfAndHalf) {
      setFlavors([]);
      return;
    }
    let cancelled = false;
    publicMenuApi
      .getProduct(slug, product.id)
      .then((detail) => {
        if (!cancelled) setFlavors(detail.halfAndHalfFlavors ?? []);
      })
      .catch(() => {
        if (!cancelled) setFlavors([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, slug, product]);

  const selectedVariation = useMemo(
    () => product?.variations.find((v) => v.id === variationId) ?? null,
    [product, variationId],
  );

  // Filter compatible second flavors for selected variation
  const compatibleFlavors = useMemo(() => {
    if (!selectedVariation) return flavors;
    return flavors.filter((f) => {
      const sameGroup = f.variations.filter(
        (v) => v.name.trim().toLowerCase() === selectedVariation.name.trim().toLowerCase(),
      );
      if (!sameGroup.length) return true;
      return sameGroup.some(
        (v) => v.value.trim().toLowerCase() === selectedVariation.value.trim().toLowerCase(),
      );
    });
  }, [flavors, selectedVariation]);

  // Reset second flavor if no longer compatible with selected size
  useEffect(() => {
    if (halfAndHalf && secondFlavorId && !compatibleFlavors.some((f) => f.id === secondFlavorId)) {
      setSecondFlavorId('');
    }
  }, [halfAndHalf, secondFlavorId, compatibleFlavors]);

  const buildSelectedOptions = (): SelectedOptionInput[] => {
    if (!product) return [];
    const list: SelectedOptionInput[] = [];
    for (const opt of product.options) {
      if (opt.values.length > 0) {
        const vals = selectedValues[opt.id] ?? [];
        if (vals.length > 0) list.push({ optionId: opt.id, values: vals });
      } else {
        const qty = toggleQuantities[opt.id] ?? 0;
        if (qty > 0) list.push({ optionId: opt.id, quantity: qty });
      }
    }
    return list;
  };

  // Validate required / min / max constraints on options
  const validationMessage = useMemo(() => {
    if (product) {
      if (halfAndHalf && !secondFlavorId) {
        return 'Selecione o segundo sabor para o pedido meio a meio.';
      }
      for (const opt of product.options) {
        const effectiveMin = opt.minSelect > 0 ? opt.minSelect : opt.required ? 1 : 0;
        const effectiveMax = Math.max(opt.maxSelect || 1, effectiveMin || 1);
        const count =
          opt.values.length > 0
            ? (selectedValues[opt.id]?.length ?? 0)
            : (toggleQuantities[opt.id] ?? 0);
        if (count < effectiveMin) {
          return `Selecione ao menos ${effectiveMin} opção(ões) em "${opt.name}".`;
        }
        if (count > effectiveMax) {
          return `Selecione no máximo ${effectiveMax} opção(ões) em "${opt.name}".`;
        }
      }
    }
    return null;
  }, [product, halfAndHalf, secondFlavorId, selectedValues, toggleQuantities]);

  const itemPayload: PublicOrderItemPayload | null = useMemo(() => {
    if (combo) {
      return {
        comboId: combo.id,
        quantity,
        comboSelectedProductIds: comboOptionalIds,
        notes: notes.trim() || undefined,
      };
    }
    if (!product) return null;
    if (halfAndHalf && !secondFlavorId) return null;
    const selectedOptions = buildSelectedOptions();
    return {
      productId: product.id,
      variationId: variationId || undefined,
      quantity,
      halfAndHalf: halfAndHalf || undefined,
      secondFlavorProductId: halfAndHalf ? secondFlavorId : undefined,
      selectedOptions: selectedOptions.length ? selectedOptions : undefined,
      notes: notes.trim() || undefined,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combo, product, quantity, comboOptionalIds, notes, variationId, halfAndHalf, secondFlavorId, selectedValues, toggleQuantities]);

  // Ask backend for authoritative price quote whenever selection changes
  useEffect(() => {
    if (!open || !itemPayload || validationMessage) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      publicMenuApi
        .quoteCart(slug, orderType, [itemPayload])
        .then((q) => {
          if (cancelled) return;
          const first = q.items[0];
          if (first) {
            setServerLineTotal(first.lineTotal);
            const perUnit = Number(first.lineTotal) / Math.max(1, quantity);
            setServerUnitPrice(perUnit.toFixed(2));
          }
          setQuoteError(null);
        })
        .catch((err) => {
          if (!cancelled) setQuoteError(err instanceof Error ? err.message : 'Erro ao calcular preço');
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, slug, orderType, itemPayload, validationMessage, quantity]);

  // Fallback display price while server quote loads
  const fallbackUnitPrice = useMemo(() => {
    if (combo) return Number(combo.comboPrice) || 0;
    if (!product) return 0;
    return Number(product.salePrice) + Number(selectedVariation?.priceDelta ?? 0);
  }, [combo, product, selectedVariation]);

  const displayedTotal = serverLineTotal
    ? Number(serverLineTotal)
    : fallbackUnitPrice * quantity;

  const toggleValueSelection = (opt: PublicProductOption, val: string) => {
    const effectiveMax = Math.max(opt.maxSelect || 1, opt.required ? 1 : 0);
    setSelectedValues((prev) => {
      const current = prev[opt.id] ?? [];
      if (effectiveMax === 1) {
        if (current.includes(val) && !opt.required && opt.minSelect === 0) {
          return { ...prev, [opt.id]: [] };
        }
        return { ...prev, [opt.id]: [val] };
      }
      if (current.includes(val)) {
        return { ...prev, [opt.id]: current.filter((v) => v !== val) };
      }
      if (current.length >= effectiveMax) return prev;
      return { ...prev, [opt.id]: [...current, val] };
    });
  };

  const handleConfirm = () => {
    if (validationMessage || quoteError) return;

    const unitPriceStr = serverUnitPrice ?? fallbackUnitPrice.toFixed(2);
    const totalStr = serverLineTotal ?? (fallbackUnitPrice * quantity).toFixed(2);

    if (combo) {
      const optionalNames = combo.items
        .filter((i) => i.optional && comboOptionalIds.includes(i.productId))
        .map((i) => `+ ${i.product.name}`);

      onConfirm(
        {
          cartItemId: editingItem?.cartItemId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          kind: 'COMBO',
          comboId: combo.id,
          name: combo.name,
          imageUrl: combo.imageUrl,
          comboSelectedProductIds: comboOptionalIds,
          customizationSummary: optionalNames,
          notes: notes.trim() || undefined,
          quantity,
          estimatedUnitPrice: unitPriceStr,
          estimatedTotal: totalStr,
          available: combo.available,
        },
        editingItem?.cartItemId,
      );
      onClose();
      return;
    }

    if (!product) return;
    const selectedOptions = buildSelectedOptions();
    const secondFlavor = halfAndHalf ? compatibleFlavors.find((f) => f.id === secondFlavorId) : null;
    const summary: string[] = [];
    if (selectedVariation) summary.push(`${selectedVariation.name}: ${selectedVariation.value}`);
    if (halfAndHalf && secondFlavor) summary.push(`Meio a meio com ${secondFlavor.name}`);
    for (const opt of product.options) {
      if (opt.values.length > 0) {
        const vals = selectedValues[opt.id] ?? [];
        if (vals.length) summary.push(`${opt.name}: ${vals.join(', ')}`);
      } else {
        const q = toggleQuantities[opt.id] ?? 0;
        if (q > 0) summary.push(q > 1 ? `${q}× ${opt.name}` : opt.name);
      }
    }

    onConfirm(
      {
        cartItemId: editingItem?.cartItemId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'PRODUCT',
        productId: product.id,
        name: halfAndHalf && secondFlavor ? `${product.name} / ${secondFlavor.name}` : product.name,
        imageUrl: product.imageUrl,
        variationId: variationId || undefined,
        variationLabel: selectedVariation ? `${selectedVariation.name}: ${selectedVariation.value}` : undefined,
        halfAndHalf,
        secondFlavorProductId: halfAndHalf ? secondFlavorId : undefined,
        secondFlavorName: secondFlavor?.name,
        selectedOptions,
        customizationSummary: summary,
        notes: notes.trim() || undefined,
        quantity,
        estimatedUnitPrice: unitPriceStr,
        estimatedTotal: totalStr,
        available: product.available,
      },
      editingItem?.cartItemId,
    );
    onClose();
  };

  const title = combo ? combo.name : product ? product.name : 'Personalizar item';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      className="max-w-xl"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center rounded-md border border-line bg-white">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="p-2 text-ink-muted hover:text-ink"
              aria-label="Diminuir quantidade"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[2rem] text-center text-sm font-semibold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(99, q + 1))}
              className="p-2 text-ink-muted hover:text-ink"
              aria-label="Aumentar quantidade"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <Button
            type="button"
            disabled={!!validationMessage || !!quoteError}
            onClick={handleConfirm}
            className="flex-1 sm:flex-none"
          >
            {editingItem ? 'Atualizar item' : 'Adicionar'} · {formatCurrency(displayedTotal)}
          </Button>
        </div>
      }
    >
      {product && (
        <div className="space-y-5">
          {product.description && <p className="text-sm text-ink-muted">{product.description}</p>}

          {/* Variations / Sizes */}
          {product.variations.length > 0 && (
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Escolha o tamanho / variação
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {product.variations.map((v) => {
                  const active = variationId === v.id;
                  const delta = Number(v.priceDelta);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariationId(v.id)}
                      className={cn(
                        'flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition',
                        active
                          ? 'border-brand-600 bg-brand-50 text-brand-900'
                          : 'border-line bg-white text-ink hover:bg-surface-muted',
                      )}
                    >
                      <span className="font-medium">{v.value}</span>
                      <span className="text-xs text-ink-muted">
                        {delta === 0 ? 'Padrão' : delta > 0 ? `+ ${formatCurrency(delta)}` : formatCurrency(delta)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Half-and-Half Pizza */}
          {product.supportsHalfAndHalf && (
            <section className="rounded-lg border border-line bg-surface-subtle p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Pizza className="h-4 w-4 text-brand-600" />
                  <div>
                    <p className="text-sm font-semibold text-ink">Pedir meio a meio?</p>
                    <p className="text-xs text-ink-muted">
                      Combine dois sabores (preço calculado pelo servidor).
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={halfAndHalf}
                  onChange={(e) => setHalfAndHalf(e.target.checked)}
                  aria-label="Pedir meio a meio"
                  className="h-4 w-4 accent-brand-600"
                />
              </div>

              {halfAndHalf && (
                <div className="mt-3 space-y-2 border-t border-line pt-3">
                  <p className="text-xs font-medium text-ink-muted">Escolha o 2º sabor:</p>
                  {compatibleFlavors.length === 0 ? (
                    <p className="text-xs text-ink-subtle">Nenhum outro sabor compatível disponível.</p>
                  ) : (
                    <div className="grid max-h-44 gap-2 overflow-y-auto sm:grid-cols-2">
                      {compatibleFlavors.map((flav) => {
                        const selected = secondFlavorId === flav.id;
                        return (
                          <button
                            key={flav.id}
                            type="button"
                            onClick={() => setSecondFlavorId(flav.id)}
                            className={cn(
                              'flex items-center justify-between rounded-md border px-3 py-2 text-left text-xs transition',
                              selected
                                ? 'border-brand-600 bg-brand-50 font-semibold text-brand-900'
                                : 'border-line bg-white hover:bg-surface-muted',
                            )}
                          >
                            <span className="truncate pr-2">{flav.name}</span>
                            <span className="shrink-0 text-ink-muted">{formatCurrency(flav.salePrice)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Product Options / Addons / Customizations */}
          {product.options.map((opt) => {
            const effectiveMin = opt.minSelect > 0 ? opt.minSelect : opt.required ? 1 : 0;
            const effectiveMax = Math.max(opt.maxSelect || 1, effectiveMin || 1);
            return (
              <section key={opt.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {opt.name}
                  </h4>
                  <div className="flex items-center gap-1.5">
                    {effectiveMin > 0 && <Badge tone="warning">Obrigatório</Badge>}
                    <span className="text-[11px] text-ink-subtle">
                      {effectiveMax > 1 ? `Até ${effectiveMax}` : 'Escolha 1'}
                    </span>
                  </div>
                </div>

                {opt.values.length > 0 ? (
                  <div className="space-y-1.5">
                    {opt.values.map((val) => {
                      const checked = (selectedValues[opt.id] ?? []).includes(val.value);
                      const delta = Number(val.priceDelta);
                      return (
                        <button
                          key={val.value}
                          type="button"
                          onClick={() => toggleValueSelection(opt, val.value)}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg border px-3 py-2 text-sm transition',
                            checked
                              ? 'border-brand-600 bg-brand-50 text-brand-900'
                              : 'border-line bg-white hover:bg-surface-muted',
                          )}
                        >
                          <span>{val.value}</span>
                          <span className="text-xs font-medium text-ink-muted">
                            {delta > 0 ? `+ ${formatCurrency(delta)}` : 'Incluso'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-ink">{opt.name}</p>
                      <p className="text-xs text-ink-muted">
                        {Number(opt.priceDelta) > 0 ? `+ ${formatCurrency(opt.priceDelta)}` : 'Sem custo adicional'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setToggleQuantities((prev) => ({
                            ...prev,
                            [opt.id]: Math.max(0, (prev[opt.id] ?? 0) - 1),
                          }))
                        }
                        className="rounded border border-line p-1 text-ink-muted hover:bg-surface-muted"
                        aria-label={`Remover ${opt.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center text-sm font-semibold">
                        {toggleQuantities[opt.id] ?? 0}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setToggleQuantities((prev) => ({
                            ...prev,
                            [opt.id]: Math.min(effectiveMax, (prev[opt.id] ?? 0) + 1),
                          }))
                        }
                        className="rounded border border-line p-1 text-ink-muted hover:bg-surface-muted"
                        aria-label={`Adicionar ${opt.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}

          <Textarea
            label="Observações (opcional)"
            placeholder="Ex: sem cebola, bem assada, mandar sachês..."
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      )}

      {combo && (
        <div className="space-y-4">
          {combo.description && <p className="text-sm text-ink-muted">{combo.description}</p>}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Itens incluídos no combo
            </h4>
            <ul className="space-y-2">
              {combo.items.filter((ci) => !ci.optional || !(combo.choiceGroups ?? []).some((g) => g.productIds.includes(ci.productId))).map((ci) => {
                const isSelectedOptional = comboOptionalIds.includes(ci.productId);
                return (
                  <li
                    key={ci.id}
                    className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2 text-sm"
                  >
                    <div>
                      <span className="font-medium">
                        {ci.quantity}× {ci.product.name}
                      </span>
                      {ci.optional && <span className="ml-2 text-xs text-ink-muted">(Opcional)</span>}
                    </div>
                    {ci.optional ? (
                      <input
                        type="checkbox"
                        checked={isSelectedOptional}
                        onChange={(e) =>
                          setComboOptionalIds((prev) =>
                            e.target.checked
                              ? [...prev, ci.productId]
                              : prev.filter((id) => id !== ci.productId),
                          )
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                    ) : (
                      <Badge tone="success">Incluso</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <Textarea
            label="Observações (opcional)"
            placeholder="Alguma observação para o combo?"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      )}

      {(validationMessage || quoteError) && (
        <div className="mt-4 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{quoteError ?? validationMessage}</span>
        </div>
      )}
    </Modal>
  );
}
