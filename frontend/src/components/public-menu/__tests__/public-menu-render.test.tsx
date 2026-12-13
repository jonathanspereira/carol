import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MenuHeader } from '../header/MenuHeader';
import { CategoryNav } from '../categories/CategoryNav';
import { ProductCard } from '../products/ProductCard';
import { ComboCard } from '../products/ComboCard';
import { PublicMenuView } from '../PublicMenuView';
import type { PublicMenuResponse } from '@/types/public-menu';

const sampleMenu: PublicMenuResponse = {
  company: {
    slug: 'padaria-aurora',
    name: 'Padaria Aurora',
    logoUrl: null,
    bannerUrl: null,
    description: 'Pães e pizzas artesanais',
    contactPhone: '(81) 99999-0000',
    whatsappNumber: '5581999990000',
    address: 'Rua das Flores, 120',
    currency: 'BRL',
    timezone: 'America/Recife',
    locale: 'pt-BR',
    deliveryEnabled: true,
    pickupEnabled: true,
    minimumOrderAmount: '20.00',
    deliveryFee: '6.00',
    deliveryCondominiums: [],
    freeDeliveryThreshold: '80.00',
    estimatedPrepMinutes: 35,
    acceptedPaymentMethods: ['PIX', 'CASH', 'CREDIT_CARD'],
  },
  operatingStatus: {
    isOpen: true,
    acceptingOrders: true,
    reason: null,
    nextOpeningLabel: null,
    schedule: [],
  },
  categories: [{ id: 'cat-1', name: 'Pizzas', slug: 'pizzas', color: null, sortOrder: 0 }],
  products: [
    {
      id: 'prod-1',
      categoryId: 'cat-1',
      categoryName: 'Pizzas',
      name: 'Pizza Margherita',
      description: 'Mussarela e manjericão',
      imageUrl: null,
      salePrice: '35.00',
      available: true,
      supportsHalfAndHalf: true,
      allowsAddons: true,
      variations: [{ id: 'v1', name: 'Tamanho', value: 'Grande', priceDelta: '10.00' }],
      options: [],
    },
    {
      id: 'prod-2',
      categoryId: 'cat-1',
      categoryName: 'Pizzas',
      name: 'Pizza Especial',
      description: 'Indisponível hoje',
      imageUrl: null,
      salePrice: '45.00',
      available: false,
      supportsHalfAndHalf: false,
      allowsAddons: true,
      variations: [],
      options: [],
    },
  ],
  combos: [
    {
      id: 'combo-1',
      name: 'Combo Pizza + Refri',
      description: 'Pizza + Refri 350ml',
      imageUrl: null,
      comboPrice: '38.00',
      individualTotal: '42.00',
      discount: '4.00',
      available: true,
      items: [],
    },
  ],
};

function renderWithQuery(node: React.ReactElement): string {
  const qc = new QueryClient();
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: qc }, node));
}

describe('Public Menu UI components', () => {
  it('renders MenuHeader with open and closed states', () => {
    const openHtml = renderToStaticMarkup(
      React.createElement(MenuHeader, {
        company: sampleMenu.company,
        operatingStatus: sampleMenu.operatingStatus,
      }),
    );
    expect(openHtml).toContain('Padaria Aurora');
    expect(openHtml).toContain('Aberto agora');
    expect(openHtml).toContain('35 min');

    const closedHtml = renderToStaticMarkup(
      React.createElement(MenuHeader, {
        company: sampleMenu.company,
        operatingStatus: {
          isOpen: false,
          acceptingOrders: false,
          reason: 'Estabelecimento fechado no momento.',
          nextOpeningLabel: 'Abre amanhã às 08:00',
          schedule: [],
        },
      }),
    );
    expect(closedHtml).toContain('Fechado');
    expect(closedHtml).toContain('Abre amanhã às 08:00');
  });

  it('renders CategoryNav, ProductCard (available vs unavailable), and ComboCard', () => {
    const navHtml = renderToStaticMarkup(
      React.createElement(CategoryNav, {
        categories: sampleMenu.categories,
        hasCombos: true,
        selectedCategoryId: 'ALL',
        onSelectCategory: () => {},
        search: '',
        onSearchChange: () => {},
      }),
    );
    expect(navHtml).toContain('Todos');
    expect(navHtml).toContain('Combos');
    expect(navHtml).toContain('Pizzas');

    const availHtml = renderToStaticMarkup(
      React.createElement(ProductCard, {
        product: sampleMenu.products[0],
        canOrder: true,
        onSelect: () => {},
      }),
    );
    expect(availHtml).toContain('Pizza Margherita');
    expect(availHtml).toContain('Meio a meio');
    expect(availHtml).not.toContain('disabled=""');

    const unavailHtml = renderToStaticMarkup(
      React.createElement(ProductCard, {
        product: sampleMenu.products[1],
        canOrder: true,
        onSelect: () => {},
      }),
    );
    expect(unavailHtml).toContain('Indisponível');
    expect(unavailHtml).toContain('disabled=""');

    const comboHtml = renderToStaticMarkup(
      React.createElement(ComboCard, {
        combo: sampleMenu.combos[0],
        canOrder: true,
        onSelect: () => {},
      }),
    );
    expect(comboHtml).toContain('Combo Pizza + Refri');
    expect(comboHtml).toContain('Economize');
  });

  it('renders full PublicMenuView with initialMenu and empty menu state', () => {
    const html = renderWithQuery(
      React.createElement(PublicMenuView, { slug: 'padaria-aurora', initialMenu: sampleMenu }),
    );
    expect(html).toContain('Padaria Aurora');
    expect(html).toContain('Pizza Margherita');
    expect(html).toContain('Combo Pizza + Refri');

    const emptyHtml = renderWithQuery(
      React.createElement(PublicMenuView, {
        slug: 'padaria-aurora',
        initialMenu: { ...sampleMenu, products: [], combos: [] },
      }),
    );
    expect(emptyHtml).toContain('Cardápio sem itens disponíveis');
  });
});
