'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  PublicCartItem,
  PublicMenuResponse,
  PublicOrderItemPayload,
} from '@/types/public-menu';

const STORAGE_PREFIX = 'carol_public_cart_v1_';

interface StoredCart {
  slug: string;
  items: PublicCartItem[];
}

function storageKey(slug: string): string {
  return `${STORAGE_PREFIX}${slug}`;
}

function readStoredCart(slug: string): PublicCartItem[] {
  if (typeof window === 'undefined' || !slug) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredCart;
    if (parsed?.slug !== slug || !Array.isArray(parsed.items)) return [];
    return parsed.items.filter((i) => i && i.cartItemId && i.quantity > 0);
  } catch {
    return [];
  }
}

export function toOrderPayloadItems(items: PublicCartItem[]): PublicOrderItemPayload[] {
  return items.map((item) => ({
    ...(item.kind === 'PRODUCT' ? { productId: item.productId } : { comboId: item.comboId }),
    ...(item.variationId ? { variationId: item.variationId } : {}),
    quantity: item.quantity,
    ...(item.halfAndHalf ? { halfAndHalf: true, secondFlavorProductId: item.secondFlavorProductId } : {}),
    ...(item.selectedOptions?.length ? { selectedOptions: item.selectedOptions } : {}),
    ...(item.comboSelectedProductIds?.length ? { comboSelectedProductIds: item.comboSelectedProductIds } : {}),
    ...(item.comboGroupSelections?.length ? { comboGroupSelections: item.comboGroupSelections } : {}),
    ...(item.wantsSache !== undefined ? { wantsSache: item.wantsSache } : {}),
    ...(item.comboItemCustomizations?.length ? { comboItemCustomizations: item.comboItemCustomizations } : {}),
    ...(item.notes?.trim() ? { notes: item.notes.trim() } : {}),
  }));
}

export function usePublicCart(slug: string, menu?: PublicMenuResponse | null) {
  const [items, setItems] = useState<PublicCartItem[]>([]);
  const [hydratedSlug, setHydratedSlug] = useState<string | null>(null);

  useEffect(() => {
    const loaded = readStoredCart(slug);
    setItems(loaded);
    setHydratedSlug(slug);
  }, [slug]);

  useEffect(() => {
    if (hydratedSlug !== slug || typeof window === 'undefined' || !slug) return;
    try {
      const payload: StoredCart = { slug, items };
      window.localStorage.setItem(storageKey(slug), JSON.stringify(payload));
    } catch {
      // ignore storage quota failures
    }
  }, [items, slug, hydratedSlug]);

  // Revalidate availability when fresh menu loads
  useEffect(() => {
    if (!menu || hydratedSlug !== slug) return;
    setItems((prev) => {
      if (!prev.length) return prev;
      let changed = false;
      const productMap = new Map(menu.products.map((p) => [p.id, p]));
      const comboMap = new Map(menu.combos.map((c) => [c.id, c]));

      const next = prev.map((it) => {
        if (it.kind === 'PRODUCT' && it.productId) {
          const p = productMap.get(it.productId);
          const secondOk = !it.halfAndHalf || !it.secondFlavorProductId || !!productMap.get(it.secondFlavorProductId)?.available;
          const nextAvailable = !!p && p.available && secondOk;
          if (nextAvailable !== it.available) {
            changed = true;
            return { ...it, available: nextAvailable };
          }
        } else if (it.kind === 'COMBO' && it.comboId) {
          const c = comboMap.get(it.comboId);
          const nextAvailable = !!c && c.available;
          if (nextAvailable !== it.available) {
            changed = true;
            return { ...it, available: nextAvailable };
          }
        }
        return it;
      });
      return changed ? next : prev;
    });
  }, [menu, slug, hydratedSlug]);

  const addItem = useCallback((item: PublicCartItem) => {
    setItems((prev) => [...prev, item]);
  }, []);

  const updateItem = useCallback((cartItemId: string, updated: PublicCartItem) => {
    setItems((prev) => prev.map((it) => (it.cartItemId === cartItemId ? updated : it)));
  }, []);

  const setQuantity = useCallback((cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((it) => it.cartItemId !== cartItemId));
      return;
    }
    setItems((prev) =>
      prev.map((it) => {
        if (it.cartItemId !== cartItemId) return it;
        const unit = Number(it.estimatedUnitPrice) || 0;
        return {
          ...it,
          quantity,
          estimatedTotal: (unit * quantity).toFixed(2),
        };
      }),
    );
  }, []);

  const removeItem = useCallback((cartItemId: string) => {
    setItems((prev) => prev.filter((it) => it.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    if (typeof window !== 'undefined' && slug) {
      window.localStorage.removeItem(storageKey(slug));
    }
  }, [slug]);

  const totalQuantity = useMemo(() => items.reduce((acc, it) => acc + it.quantity, 0), [items]);
  const estimatedSubtotal = useMemo(
    () => items.reduce((acc, it) => acc + (Number(it.estimatedTotal) || 0), 0),
    [items],
  );
  const hasUnavailableItems = useMemo(() => items.some((it) => !it.available), [items]);

  return {
    items,
    totalQuantity,
    estimatedSubtotal,
    hasUnavailableItems,
    addItem,
    updateItem,
    setQuantity,
    removeItem,
    clearCart,
  };
}
