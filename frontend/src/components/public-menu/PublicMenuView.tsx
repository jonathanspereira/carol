'use client';
import { captureUtmFromLocation, readUtmAttribution } from '@/lib/utm';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { publicMenuApi } from '@/services/public-menu';
import { toOrderPayloadItems, usePublicCart } from '@/hooks/usePublicCart';
import type {
  OrderType,
  PublicCartItem,
  PublicCombo,
  PublicCreateOrderPayload,
  PublicMenuResponse,
  PublicProduct,
  PublicQuoteResponse,
} from '@/types/public-menu';
import { MenuHeader } from './header/MenuHeader';
import { CategoryNav } from './categories/CategoryNav';
import { ProductCard } from './products/ProductCard';
import { ComboCard } from './products/ComboCard';
import { ProductCustomizationModal } from './products/ProductCustomizationModal';
import { FloatingCartButton } from './cart/FloatingCartButton';
import { CartDrawer } from './cart/CartDrawer';
import { CheckoutDrawer } from './checkout/CheckoutDrawer';

interface PublicMenuViewProps {
  slug: string;
  initialMenu?: PublicMenuResponse | null;
}

export function PublicMenuView({ slug, initialMenu }: PublicMenuViewProps) {
  const router = useRouter();
  const { data: menu, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-menu', slug],
    queryFn: () => publicMenuApi.getMenu(slug),
    initialData: initialMenu ?? undefined,
    staleTime: 30_000,
  });

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('DELIVERY');
  const [customizingProduct, setCustomizingProduct] = useState<PublicProduct | null>(null);
  const [customizingCombo, setCustomizingCombo] = useState<PublicCombo | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<PublicCartItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [checkoutNeighborhood, setCheckoutNeighborhood] = useState('');
  const [couponCode, setCouponCode] = useState('');

  const [quote, setQuote] = useState<PublicQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Sync default fulfillment mode with store configuration
  useEffect(() => {
    if (!menu) return;
    if (orderType === 'DELIVERY' && !menu.company.deliveryEnabled && menu.company.pickupEnabled) {
      setOrderType('PICKUP');
    } else if (orderType === 'PICKUP' && !menu.company.pickupEnabled && menu.company.deliveryEnabled) {
      setOrderType('DELIVERY');
    }
  }, [menu, orderType]);

  const cart = usePublicCart(slug, menu);

  // UTM attribution: capture query params + persist through checkout
  useEffect(() => { captureUtmFromLocation(slug); }, [slug]);

  // Recalcula o orçamento no servidor, inclusive o desconto, enquanto o cupom é digitado.
  useEffect(() => {
    if (!menu || cart.items.length === 0 || cart.hasUnavailableItems) {
      setQuote(null); setQuoteError(null); setQuoteLoading(false); return;
    }
    // A delivery quote for condominium-based stores is only possible after
    // the customer selects the condominium in checkout.
    if (orderType === 'DELIVERY' && menu.company.deliveryCondominiums.length > 0 && !checkoutNeighborhood.trim()) {
      setQuote(null); setQuoteError(null); setQuoteLoading(false); return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    const timeout = setTimeout(() => {
      publicMenuApi.quoteCart(slug, orderType, toOrderPayloadItems(cart.items), orderType === 'DELIVERY' ? checkoutNeighborhood : undefined, couponCode.trim() || undefined)
        .then((q) => { if (!cancelled) { setQuote(q); setQuoteError(null); } })
        .catch((err) => { if (!cancelled) { setQuote(null); setQuoteError(err instanceof Error ? err.message : 'Erro ao validar itens ou cupom.'); } })
        .finally(() => { if (!cancelled) setQuoteLoading(false); });
    }, couponCode.trim() ? 350 : 0);
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [slug, menu, orderType, cart.items, cart.hasUnavailableItems, checkoutNeighborhood, couponCode]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredCombos = useMemo(() => {
    if (!menu) return [];
    if (selectedCategory !== 'ALL' && selectedCategory !== 'COMBOS') return [];
    if (!normalizedSearch) return menu.combos;
    return menu.combos.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedSearch) ||
        (c.description ?? '').toLowerCase().includes(normalizedSearch) ||
        'combos'.includes(normalizedSearch),
    );
  }, [menu, selectedCategory, normalizedSearch]);

  const filteredProducts = useMemo(() => {
    if (!menu) return [];
    if (selectedCategory === 'COMBOS') return [];
    return menu.products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.categoryId !== selectedCategory) return false;
      if (!normalizedSearch) return true;
      return (
        p.name.toLowerCase().includes(normalizedSearch) ||
        (p.description ?? '').toLowerCase().includes(normalizedSearch) ||
        (p.categoryName ?? '').toLowerCase().includes(normalizedSearch)
      );
    });
  }, [menu, selectedCategory, normalizedSearch]);

  // Group products by category when viewing ALL without search
  const categorizedSections = useMemo(() => {
    if (!menu) return [];
    const byCat = new Map<string, { id: string; name: string; products: PublicProduct[] }>();
    for (const cat of menu.categories) {
      byCat.set(cat.id, { id: cat.id, name: cat.name, products: [] });
    }
    const uncategorized: PublicProduct[] = [];
    for (const p of filteredProducts) {
      if (p.categoryId && byCat.has(p.categoryId)) {
        byCat.get(p.categoryId)!.products.push(p);
      } else {
        uncategorized.push(p);
      }
    }
    const sections = [...byCat.values()].filter((s) => s.products.length > 0);
    if (uncategorized.length > 0) {
      sections.push({ id: 'OTHER', name: 'Outros produtos', products: uncategorized });
    }
    return sections;
  }, [menu, filteredProducts]);

  const handleSelectProduct = (product: PublicProduct) => {
    setEditingCartItem(null);
    setCustomizingCombo(null);
    setCustomizingProduct(product);
  };

  const handleSelectCombo = (combo: PublicCombo) => {
    setEditingCartItem(null);
    setCustomizingProduct(null);
    setCustomizingCombo(combo);
  };

  const handleEditCartItem = (item: PublicCartItem) => {
    if (!menu) return;
    if (item.kind === 'PRODUCT' && item.productId) {
      const prod = menu.products.find((p) => p.id === item.productId);
      if (prod) {
        setCartOpen(false);
        setEditingCartItem(item);
        setCustomizingCombo(null);
        setCustomizingProduct(prod);
      }
    } else if (item.kind === 'COMBO' && item.comboId) {
      const combo = menu.combos.find((c) => c.id === item.comboId);
      if (combo) {
        setCartOpen(false);
        setEditingCartItem(item);
        setCustomizingProduct(null);
        setCustomizingCombo(combo);
      }
    }
  };

  const handleSubmitOrder = async (payload: PublicCreateOrderPayload) => {
    setSubmittingOrder(true);
    setSubmitError(null);
    try {
      const created = await publicMenuApi.createOrder(slug, { ...payload, ...readUtmAttribution(slug) });
      cart.clearCart();
      setCheckoutOpen(false);
      router.push(`/cardapio/${slug}/pedido/${created.trackingToken}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Não foi possível enviar o pedido.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-subtle">
        <Skeleton className="h-48 w-full rounded-none" />
        <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !menu) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorState
          message="Cardápio não encontrado ou temporariamente indisponível."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const canOrder =
    menu.operatingStatus.acceptingOrders &&
    (menu.company.deliveryEnabled || menu.company.pickupEnabled);
  const quotedSubtotal = quote
    ? Number(quote.subtotal) + Number(quote.additionsTotal)
    : cart.estimatedSubtotal;

  return (
    <div className="min-h-screen bg-surface-subtle pb-24">
      <MenuHeader company={menu.company} operatingStatus={menu.operatingStatus} />

      <CategoryNav
        categories={menu.categories}
        hasCombos={menu.combos.length > 0}
        selectedCategoryId={selectedCategory}
        onSelectCategory={setSelectedCategory}
        search={search}
        onSearchChange={setSearch}
      />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        {menu.products.length === 0 && menu.combos.length === 0 ? (
          <EmptyState
            title="Cardápio sem itens disponíveis"
            description="Este estabelecimento ainda não publicou produtos no cardápio online."
          />
        ) : filteredCombos.length === 0 && filteredProducts.length === 0 ? (
          <EmptyState
            title="Nenhum item encontrado"
            description="Tente buscar outro termo ou selecione outra categoria."
          />
        ) : (
          <>
            {filteredCombos.length > 0 && (
              <section aria-labelledby="section-combos" className="space-y-3">
                <h2 id="section-combos" className="text-lg font-bold text-ink">
                  Combos especiais
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {filteredCombos.map((combo) => (
                    <ComboCard
                      key={combo.id}
                      combo={combo}
                      canOrder={canOrder}
                      onSelect={handleSelectCombo}
                    />
                  ))}
                </div>
              </section>
            )}

            {categorizedSections.map((section) => (
              <section key={section.id} aria-labelledby={`cat-${section.id}`} className="space-y-3">
                <h2 id={`cat-${section.id}`} className="text-lg font-bold text-ink">
                  {section.name}
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {section.products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      canOrder={canOrder}
                      onSelect={handleSelectProduct}
                    />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </main>

      <footer className="border-t border-line bg-white py-6 text-center text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <Store className="h-3.5 w-3.5 text-brand-600" />
          Cardápio digital powered by <strong className="text-ink">CAROL</strong>
        </span>
      </footer>

      <FloatingCartButton
        itemCount={cart.totalQuantity}
        subtotal={quotedSubtotal}
        onClick={() => setCartOpen(true)}
      />

      <ProductCustomizationModal
        slug={slug}
        orderType={orderType}
        product={customizingProduct}
        combo={customizingCombo}
        editingItem={editingCartItem}
        open={!!customizingProduct || !!customizingCombo}
        onClose={() => {
          setCustomizingProduct(null);
          setCustomizingCombo(null);
          setEditingCartItem(null);
        }}
        onConfirm={(item, editingId) => {
          if (editingId) cart.updateItem(editingId, item);
          else cart.addItem(item);
        }}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        company={menu.company}
        orderType={orderType}
        items={cart.items}
        quote={quote}
        quoteLoading={quoteLoading}
        quoteError={quoteError}
        deliveryFeePending={orderType === 'DELIVERY' && menu.company.deliveryCondominiums.length > 0 && !checkoutNeighborhood.trim()}
        acceptingOrders={canOrder}
        onQuantityChange={cart.setQuantity}
        onEditItem={handleEditCartItem}
        onRemoveItem={cart.removeItem}
        onClearCart={cart.clearCart}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setSubmitError(null);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutDrawer
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        company={menu.company}
        orderType={orderType}
        onOrderTypeChange={setOrderType}
        items={cart.items}
        quote={quote}
        submitting={submittingOrder}
        submitError={submitError}
        onSubmitOrder={handleSubmitOrder}
        neighborhoodValue={checkoutNeighborhood}
        onNeighborhoodChange={setCheckoutNeighborhood}
        couponCode={couponCode}
        onCouponChange={setCouponCode}
        quoteError={quoteError}
        quoteLoading={quoteLoading}
      />
    </div>
  );
}
