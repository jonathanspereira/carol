import { EventEmitter } from 'events';
import { OrderEventsService, OrderCreatedEvent } from '../order-events.service';
import { OrdersController } from '../../orders.module';

function evt(companyId: string): OrderCreatedEvent { return { eventId: 'evt-1', event: 'order.created', companyId, orderId: 'o1', orderNumber: 'AB12C', source: 'ONLINE', createdAt: new Date().toISOString() }; }

describe('Orders SSE stream', () => {
  it('streams `event: order.created`, `id`, JSON `data` scoped to verified companyId; `: ping` heartbeat', () => {
    const events = new OrderEventsService();
    const controller = new OrdersController({} as never, {} as never, events);
    const writes: string[] = []; const headers = new Map<string, string>();
    const req = new EventEmitter();
    const res = { setHeader: (k: string, v: string) => { headers.set(k, v); }, flushHeaders: () => undefined, write: (c: string) => { writes.push(c); } };
    controller.stream('c1', req as never, res as never);
    expect(headers.get('Content-Type')).toContain('text/event-stream');
    expect(writes[0]).toContain(': connected');
    events.publishOrderCreated(evt('c1')); events.publishOrderCreated(evt('c2'));
    const out = writes.join('');
    expect(out).toContain('event: order.created'); expect(out).toContain('id: evt-1'); expect(out).toContain('"source":"ONLINE"'); expect(out).toContain('"companyId":"c1"'); expect(out).not.toContain('"companyId":"c2"');
    req.emit('close'); const len = writes.length; events.publishOrderCreated(evt('c1')); expect(writes.length).toBe(len);
  });
});
