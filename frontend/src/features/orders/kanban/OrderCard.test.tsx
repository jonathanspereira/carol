import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => undefined }) }));

import { OrderCard, type KanbanOrder } from './OrderCard';

function order(over: Partial<KanbanOrder> = {}): KanbanOrder { return { id: 'o1', orderNumber: 'AB12C', total: '30.00', status: 'PENDING', paymentStatus: 'PENDING', createdAt: new Date().toISOString(), orderType: 'PICKUP', source: 'INTERNAL', ...over }; }
const noop = () => undefined;

function render(o: KanbanOrder): string { return renderToStaticMarkup(<OrderCard order={o} onAdvance={noop} onReject={noop} onReview={noop} onPayment={noop} />); }

describe('OrderCard header indicators', () => {
  it('source + delivery icons immediately beside order number; accessible labels; actual data', () => { const html = render(order({ orderNumber: 'Z9X8Y', source: 'ONLINE', orderType: 'DELIVERY' })); expect(html).toContain('Z9X8Y'); expect(html).toContain('Origem: pedido online'); expect(html).toContain('Tipo: entrega'); expect(html).toContain('Pedido online'); expect(html).toContain('Entrega'); expect(html).not.toContain('Origem: pedido interno'); });
  it('internal + pickup variant', () => { const html = render(order({ source: 'INTERNAL', orderType: 'PICKUP' })); expect(html).toContain('Origem: pedido interno'); expect(html).toContain('Tipo: retirada'); expect(html).toContain('Retirada'); });
  it('shows condominium and unit from delivery address and removes order status and delivery type badges', () => {
    const html = render(order({ status: 'IN_PREPARATION', orderType: 'DELIVERY', delivery: { addressJson: { neighborhood: 'Residencial das Flores', number: 'Bloco B, apto 204' } } }));
    expect(html).toContain('Condomínio:');
    expect(html).toContain('Residencial das Flores');
    expect(html).toContain('Unidade:');
    expect(html).toContain('Bloco B, apto 204');
    expect(html).not.toContain('Em preparo');
    expect(html).not.toContain('Entrega</span>');
    expect(html).toContain('A cobrar');
  });
  it('shows sache preference saved on online order items', () => {
    const yes = render(order({ source: 'ONLINE', items: [{ id: 'i1', name: 'Pizza', quantity: '1', total: '30.00', unitPrice: '30.00', customizationJson: { wantsSache: true } }] }));
    const no = render(order({ source: 'ONLINE', items: [{ id: 'i1', name: 'Pizza', quantity: '1', total: '30.00', unitPrice: '30.00', customizationJson: { wantsSache: false } }] }));
    expect(yes).toContain('Sachê: Sim');
    expect(no).toContain('Sachê: Não');
  });
  it('shows payment status names in Portuguese without duplicating the kanban order status', () => {
    const preparing = render(order({ status: 'IN_PREPARATION', paymentStatus: 'PENDING' }));
    expect(preparing).not.toContain('Em preparo');
    expect(preparing).toContain('A cobrar');
    expect(preparing).not.toContain('IN_PREPARATION');
    expect(preparing).not.toContain('PENDING');
    const refunded = render(order({ status: 'CANCELLED', paymentStatus: 'PARTIALLY_REFUNDED' }));
    expect(refunded).not.toContain('Cancelado');
    expect(refunded).toContain('Parcialmente estornado');
  });
});
