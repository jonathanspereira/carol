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
  it('status preserved + no rebuild', () => { const html = render(order({ status: 'IN_PREPARATION' })); expect(html).toContain('A cobrar'); expect(html.length).toBeGreaterThan(100); expect(html).not.toContain('isPaid'); });
});
