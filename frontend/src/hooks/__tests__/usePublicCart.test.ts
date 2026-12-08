import { describe, expect, it } from 'vitest';
import { toOrderPayloadItems } from '../usePublicCart';
import type { PublicCartItem } from '@/types/public-menu';

describe('toOrderPayloadItems', () => {
  it('maps product, half-and-half, and combo cart items without trusting client prices', () => {
    const cart: PublicCartItem[] = [
      {
        cartItemId: '1',
        kind: 'PRODUCT',
        productId: 'prod-1',
        name: 'Pizza Margherita / Pizza Calabresa',
        variationId: 'var-g',
        halfAndHalf: true,
        secondFlavorProductId: 'prod-2',
        selectedOptions: [{ optionId: 'opt-1', values: ['Catupiry'] }],
        customizationSummary: ['Tamanho: Grande', 'Meio a meio com Pizza Calabresa'],
        notes: 'Bem assada',
        quantity: 2,
        estimatedUnitPrice: '45.00',
        estimatedTotal: '90.00',
        available: true,
      },
      {
        cartItemId: '2',
        kind: 'COMBO',
        comboId: 'combo-1',
        name: 'Combo Família',
        comboSelectedProductIds: ['opt-drink'],
        customizationSummary: ['+ Refrigerante'],
        quantity: 1,
        estimatedUnitPrice: '60.00',
        estimatedTotal: '60.00',
        available: true,
      },
    ];

    const payload = toOrderPayloadItems(cart);
    expect(payload).toHaveLength(2);
    expect(payload[0]).toEqual({
      productId: 'prod-1',
      variationId: 'var-g',
      quantity: 2,
      halfAndHalf: true,
      secondFlavorProductId: 'prod-2',
      selectedOptions: [{ optionId: 'opt-1', values: ['Catupiry'] }],
      notes: 'Bem assada',
    });
    expect(payload[0]).not.toHaveProperty('estimatedUnitPrice');
    expect(payload[1]).toEqual({
      comboId: 'combo-1',
      quantity: 1,
      comboSelectedProductIds: ['opt-drink'],
    });
  });
});
