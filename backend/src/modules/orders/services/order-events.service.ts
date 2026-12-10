import { Injectable, Logger } from '@nestjs/common';

export interface OrderCreatedEvent {
  /** unique event identifier */
  eventId: string;
  event: 'order.created';
  /** store scoping */
  companyId: string;
  orderId: string;
  orderNumber: string;
  /** INTERNAL | ONLINE */
  source: string;
  orderType?: string;
  createdAt: string;
}

type Listener = (event: OrderCreatedEvent) => void;

/**
 * In-memory per-store order event bus + SSE fan-out.
 * Single-process (Render web service); events are published only AFTER successful persistence.
 * No replay of historical events; subscribers receive only events published while connected.
 */
@Injectable()
export class OrderEventsService {
  private readonly logger = new Logger('OrderEvents');
  private readonly subscribers = new Map<string, Set<Listener>>();

  subscribe(companyId: string, listener: Listener): () => void {
    let set = this.subscribers.get(companyId);
    if (!set) { set = new Set(); this.subscribers.set(companyId, set); }
    set.add(listener);
    return () => { const s = this.subscribers.get(companyId); if (s) { s.delete(listener); if (!s.size) this.subscribers.delete(companyId); } };
  }

  publishOrderCreated(event: OrderCreatedEvent): void {
    try {
      const listeners = this.subscribers.get(event.companyId);
      if (!listeners?.size) return;
      for (const listener of [...listeners]) { try { listener(event); } catch (err) { this.logger.warn(`listener error: ${(err as Error).message}`); } }
    } catch (err) { this.logger.error(`publish failed: ${(err as Error).message}`); }
  }
}
