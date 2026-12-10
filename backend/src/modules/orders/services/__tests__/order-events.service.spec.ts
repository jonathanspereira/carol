import { OrderEventsService, OrderCreatedEvent } from '../order-events.service';

function evt(companyId: string, orderId: string, eventId = 'e1'): OrderCreatedEvent { return { eventId, event: 'order.created', companyId, orderId, orderNumber: 'AB12C', source: 'ONLINE', createdAt: new Date().toISOString() }; }

describe('OrderEventsService', () => {
  it('fans out to listeners scoped to the correct store only', () => { const svc = new OrderEventsService(); const a: OrderCreatedEvent[] = []; const b: OrderCreatedEvent[] = []; svc.subscribe('comp-a', (e) => a.push(e)); svc.subscribe('comp-b', (e) => b.push(e)); svc.publishOrderCreated(evt('comp-a', 'o1')); expect(a).toHaveLength(1); expect(b).toHaveLength(0); expect(a[0].orderId).toBe('o1'); expect(a[0].source).toBe('ONLINE'); });

  it('unsubscribe stops events; safe to call twice', () => { const svc = new OrderEventsService(); const got: string[] = []; const off = svc.subscribe('c', (e) => got.push(e.eventId)); off(); svc.publishOrderCreated(evt('c', 'x')); expect(got).toHaveLength(0); off(); });

  it('no replay for subscribers connected after publish', () => { const svc = new OrderEventsService(); svc.publishOrderCreated(evt('c', 'old')); const got: string[] = []; svc.subscribe('c', (e) => got.push(e.orderId)); expect(got).toHaveLength(0); });
});
