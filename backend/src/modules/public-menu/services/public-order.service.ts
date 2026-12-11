import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentMethod, Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { OrderPricingService } from '../../pricing/services/order-pricing.service';
import { OrderService } from '../../orders/services/order.service';
import { OrderEventsService } from '../../orders/services/order-events.service';
import { randomUUID } from 'crypto';
import { PublicCreateOrderDto } from '../dto/public-menu.dto';
import { PublicCatalogService } from './public-catalog.service';
import { money, toDecimal } from '../../../common/utils/money';
import { buildPixPayload } from './pix-payload';

const STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: 'Recebido',
  PENDING: 'Recebido',
  CONFIRMED: 'Confirmado',
  IN_PREPARATION: 'Em preparo',
  READY: 'Pronto',
  OUT_FOR_DELIVERY: 'Saiu para entrega',
  DELIVERED: 'Entregue',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Aguardando pagamento',
  PARTIALLY_PAID: 'Parcialmente pago',
  PAID: 'Pago',
  PARTIALLY_REFUNDED: 'Estorno parcial',
  REFUNDED: 'Estornado',
};

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

@Injectable()
export class PublicOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: PublicCatalogService,
    private readonly orderPricing: OrderPricingService,
    private readonly orders: OrderService,
    private readonly audit: AuditService,
    private readonly events: OrderEventsService,
  ) {}

  async createPublicOrder(slug: string, dto: PublicCreateOrderDto, ip?: string) {
    const ctx = await this.catalog.resolveMenuContext(slug);

    if (!ctx.operatingStatus.acceptingOrders) {
      throw new BadRequestException(
        ctx.operatingStatus.reason ?? 'O estabelecimento não está aceitando pedidos online no momento.',
      );
    }

    this.catalog.validateFulfillmentType(ctx, dto.orderType);

    if (dto.orderType === 'DELIVERY') {
      if (!dto.deliveryAddress?.street?.trim() || !dto.deliveryAddress?.neighborhood?.trim()) {
        throw new BadRequestException('Informe rua e bairro para entrega.');
      }
    }

    if (!ctx.acceptedPaymentMethods.includes(dto.paymentMethod)) {
      throw new BadRequestException('Forma de pagamento não aceita por este estabelecimento.');
    }

    if (dto.idempotencyKey) {
      const existing = await this.prisma.order.findFirst({
        where: { companyId: ctx.companyId, idempotencyKey: dto.idempotencyKey },
      });
      if (existing?.trackingToken) {
        return this.getOrderTracking(existing.trackingToken);
      }
    }

    const prepared = await this.orders.prepareOrderLines(
      ctx.companyId,
      this.catalog.toOrderItemDtos(dto.items),
      {
        enforceAvailability: true,
        allowManualAdditions: false,
        allowNegativeStock: ctx.settings.allowNegativeStock,
      },
    );

    const preDelivery = this.orderPricing.computeOrderTotals(prepared.pricingLines, {
      deliveryFee: 0,
      orderDiscount: 0,
    });
    const itemsTotal = money(preDelivery.subtotal.plus(preDelivery.additionsTotal));

    if (itemsTotal.lt(ctx.settings.minimumOrderAmount)) {
      throw new BadRequestException(
        `Pedido mínimo para esta loja é R$ ${ctx.settings.minimumOrderAmount.toFixed(2)}.`,
      );
    }

    const deliveryFee = this.catalog.computeDeliveryFee(ctx, dto.orderType, itemsTotal, dto.orderType === 'DELIVERY' ? dto.deliveryAddress?.neighborhood : null);
    const coupon = await this.orders.resolveCoupon(ctx.companyId, dto.couponCode);
    const orderDiscount = coupon ? coupon.value : 0;
    const orderDiscountType = coupon ? coupon.type : 'VALUE';
    const totals = this.orderPricing.computeOrderTotals(prepared.pricingLines, {
      deliveryFee,
      orderDiscount,
      orderDiscountType,
    });
    const { profit } = this.orderPricing.computeProfit(totals.total, prepared.costTotal);

    let lineDiscounts = money(0);
    for (const l of prepared.pricingLines) lineDiscounts = lineDiscounts.plus(this.orderPricing.computeLineTotal(l).discount);
    const orderLevelDiscount = money(totals.discountTotal.minus(lineDiscounts));
    const couponDiscountAmount = coupon ? (orderLevelDiscount.isNegative() ? money(0) : orderLevelDiscount) : money(0);

    const utmSource = (dto.utmSource ?? dto.utm_source)?.trim() || null;
    const utmMedium = (dto.utmMedium ?? dto.utm_medium)?.trim() || null;
    const utmCampaign = (dto.utmCampaign ?? dto.utm_campaign)?.trim() || null;
    const utmContent = (dto.utmContent ?? dto.utm_content)?.trim() || null;
    const utmTerm = (dto.utmTerm ?? dto.utm_term)?.trim() || null;

    let changeForDecimal: ReturnType<typeof money> | null = null;
    if (dto.changeFor !== undefined && dto.changeFor !== null) {
      if (dto.paymentMethod !== 'CASH') {
        throw new BadRequestException('Troco só pode ser informado para pagamento em dinheiro.');
      }
      changeForDecimal = money(dto.changeFor);
      if (changeForDecimal.lt(totals.total)) {
        throw new BadRequestException('O valor para troco deve ser maior ou igual ao total do pedido.');
      }
    }

    const cleanName = dto.customerName.trim();
    const cleanPhone = dto.customerPhone.trim();
    const phoneDigits = normalizePhoneDigits(cleanPhone);
    if (phoneDigits.length < 8) {
      throw new BadRequestException('Telefone inválido.');
    }
    const cleanEmail = dto.customerEmail?.trim().toLowerCase() || null;

    const trackingToken = randomBytes(24).toString('hex');
    const estimatedDeliveryAt = new Date(Date.now() + ctx.settings.estimatedPrepMinutes * 60 * 1000);
    const deliveryAddressJson =
      dto.orderType === 'DELIVERY' && dto.deliveryAddress
        ? ({
            postalCode: dto.deliveryAddress.postalCode?.trim() || undefined,
            street: dto.deliveryAddress.street.trim(),
            number: dto.deliveryAddress.number?.trim() || undefined,
            neighborhood: dto.deliveryAddress.neighborhood.trim(),
            complement: dto.deliveryAddress.complement?.trim() || undefined,
            city: dto.deliveryAddress.city?.trim() || undefined,
            state: dto.deliveryAddress.state?.trim() || undefined,
            reference: dto.deliveryAddress.reference?.trim() || undefined,
          } as Prisma.InputJsonValue)
        : undefined;

    const created = await this.prisma.$transaction(async (tx) => {
      // Find or create customer scoped strictly to companyId
      const registeredAccount = await tx.customerAccount.findFirst({
        where: { companyId: ctx.companyId, phoneNormalized: phoneDigits, active: true },
        include: { customer: true },
      });
      let customer = registeredAccount?.customer ?? await tx.customer.findFirst({
        where: {
          companyId: ctx.companyId,
          deletedAt: null,
          OR: [{ phone: cleanPhone }, { phone: phoneDigits }],
        },
      });
      if (!customer) {
        customer = await tx.customer.create({
          data: {
            companyId: ctx.companyId,
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
          },
        });
      } else if (customer.name !== cleanName || (cleanEmail && customer.email !== cleanEmail)) {
        // The checkout name is authoritative for this order. Keep the existing
        // customer record, but synchronize the name entered by the customer so
        // online orders do not keep displaying a stale profile name.
        customer = await tx.customer.update({
          where: { id: customer.id },
          data: {
            name: cleanName,
            ...(cleanEmail ? { email: cleanEmail } : {}),
          },
        });
      }

      if (dto.orderType === 'DELIVERY' && dto.deliveryAddress) {
        const addrStreet = dto.deliveryAddress.street.trim();
        const addrNumber = dto.deliveryAddress.number?.trim() || null;
        const existingAddr = await tx.customerAddress.findFirst({
          where: { companyId: ctx.companyId, customerId: customer.id, street: addrStreet, number: addrNumber },
        });
        if (!existingAddr) {
          await tx.customerAddress.create({
            data: {
              companyId: ctx.companyId,
              customerId: customer.id,
              label: 'Entrega Online',
              street: addrStreet,
              number: addrNumber,
              complement: dto.deliveryAddress.complement?.trim() || null,
              neighborhood: dto.deliveryAddress.neighborhood.trim(),
              city: dto.deliveryAddress.city?.trim() || null,
              state: dto.deliveryAddress.state?.trim() || null,
              postalCode: dto.deliveryAddress.postalCode?.trim() || null,
              reference: dto.deliveryAddress.reference?.trim() || null,
            },
          });
        }
      }

      const orderNumber = await this.orders.nextOrderNumber(tx, ctx.companyId);
      if (coupon?.singleUse) {
        if (coupon.customerId !== customer.id) throw new BadRequestException('Este cupom de fidelidade pertence a outro cliente.');
        const consumed = await tx.coupon.updateMany({ where: { id: coupon.id, companyId: ctx.companyId, singleUse: true, usedAt: null, customerId: customer.id }, data: { usedAt: new Date(), active: false } });
        if (!consumed.count) throw new BadRequestException('Este cupom já foi utilizado ou não pertence a este cliente.');
      }
      const order = await tx.order.create({
        data: {
          companyId: ctx.companyId,
          orderNumber,
          customerId: customer.id,
          responsibleUserId: null,
          cashSessionId: null, // Never auto-bind online order to an open cash register
          orderType: dto.orderType,
          source: 'ONLINE',
          status: 'PENDING',
          paymentStatus: 'PENDING',
          trackingToken,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          additionsTotal: totals.additionsTotal,
          deliveryFee: totals.deliveryFee,
          total: totals.total,
          costTotal: money(prepared.costTotal),
          profit,
          couponId: coupon?.id ?? null,
          couponCode: coupon?.code ?? null,
          couponDiscountAmount,
          utmSource,
          utmMedium,
          utmCampaign,
          utmContent,
          utmTerm,
          notes: dto.notes?.trim() || null,
          deliveryAddressJson,
          deliveryInstructions: dto.deliveryInstructions?.trim() || null,
          estimatedDeliveryAt,
          idempotencyKey: dto.idempotencyKey ?? null,
          items: { create: prepared.lines },
        },
      });

      if (order.orderType === 'DELIVERY') {
        await tx.delivery.create({
          data: {
            companyId: ctx.companyId,
            orderId: order.id,
            deliveryFee: totals.deliveryFee,
            instructions: dto.deliveryInstructions?.trim() || null,
            addressJson: deliveryAddressJson,
            estimatedDeliveryAt,
          },
        });
      }

      // Register payment intent strictly as PENDING (never PAID / never touches CashMovement or FinancialTransaction)
      const cardType =
        dto.paymentMethod === 'CREDIT_CARD'
          ? 'CREDIT'
          : dto.paymentMethod === 'DEBIT_CARD'
            ? 'DEBIT'
            : 'NOT_APPLICABLE';

      await tx.payment.create({
        data: {
          companyId: ctx.companyId,
          orderId: order.id,
          method: dto.paymentMethod,
          cardType,
          installments: 1,
          amount: totals.total,
          feeAmount: money(0),
          netAmount: totals.total,
          changeFor: changeForDecimal,
          status: 'PENDING',
          cashSessionId: null,
          reference: 'ONLINE_CHECKOUT',
        },
      });

      // Inventory + order + payment + customer commit atomically (no created order without its movements)
      if (ctx.settings.deductInventoryOnStatus === 'PENDING') {
        await this.orders.applyInventoryDeduction(ctx.companyId, order.id, undefined, tx);
      }

      return order;
    });

    await this.audit.record({
      companyId: ctx.companyId,
      action: 'public_order.create',
      entityType: 'Order',
      entityId: created.id,
      ip: ip ?? null,
      after: {
        orderNumber: created.orderNumber,
        source: 'ONLINE',
        orderType: created.orderType,
        paymentMethod: dto.paymentMethod,
        total: created.total,
      },
    });

    // Real-time notification for Gestor de Pedidos: only after successful commit; only new online orders.
    this.events.publishOrderCreated({
      eventId: randomUUID(),
      event: 'order.created',
      companyId: ctx.companyId,
      orderId: created.id,
      orderNumber: created.orderNumber,
      source: 'ONLINE',
      orderType: created.orderType,
      createdAt: created.createdAt.toISOString(),
    });

    return this.getOrderTracking(trackingToken);
  }

  async getOrderTracking(trackingToken: string) {
    if (!/^[a-f0-9]{32,128}$/i.test(trackingToken)) {
      throw new NotFoundException('Pedido não encontrado');
    }

    const order = await this.prisma.order.findFirst({
      where: { trackingToken },
      include: {
        items: {
          select: {
            name: true,
            quantity: true,
            unitPrice: true,
            additions: true,
            total: true,
            customizationJson: true,
            notes: true,
          },
        },
        payments: {
          select: {
            method: true,
            status: true,
            amount: true,
            changeFor: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        delivery: {
          select: {
            status: true,
            estimatedDeliveryAt: true,
            deliveredAt: true,
          },
        },
        customer: {
          select: { name: true },
        },
      },
    });

    if (!order) throw new NotFoundException('Pedido não encontrado');

    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId: order.companyId },
      include: { company: { select: { name: true } } },
    });

    const primaryPayment = order.payments[0] ?? null;
    const pixCopyPaste = primaryPayment?.method === PaymentMethod.PIX && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && settings?.pixKey && settings?.pixMerchantName && settings?.pixMerchantCity
      ? buildPixPayload({ key: settings.pixKey, merchantName: settings.pixMerchantName, merchantCity: settings.pixMerchantCity, amount: money(order.total).toFixed(2), txid: order.orderNumber })
      : null;
    const customerFirstName = order.customer?.name?.trim().split(/\s+/)[0] || 'Cliente';

    return {
      orderNumber: order.orderNumber,
      trackingToken: order.trackingToken,
      source: order.source,
      status: order.status,
      statusLabel: STATUS_LABELS[order.status] ?? order.status,
      paymentStatus: order.paymentStatus,
      paymentStatusLabel: PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus,
      paymentMethod: (primaryPayment?.method as PaymentMethod | undefined) ?? null,
      pixCopyPaste,
      changeFor: primaryPayment?.changeFor ? money(primaryPayment.changeFor).toFixed(2) : null,
      orderType: order.orderType,
      customerFirstName,
      subtotal: money(order.subtotal).toFixed(2),
      additionsTotal: money(order.additionsTotal).toFixed(2),
      discountTotal: money(order.discountTotal).toFixed(2),
      deliveryFee: money(order.deliveryFee).toFixed(2),
      total: money(order.total).toFixed(2),
      estimatedPrepMinutes: settings?.estimatedPrepMinutes ?? 30,
      estimatedDeliveryAt: order.estimatedDeliveryAt,
      deliveryStatus: order.delivery?.status ?? null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      cancelledAt: order.cancelledAt,
      cancellationReason: order.cancellationReason,
      items: order.items.map((it) => ({
        name: it.name,
        quantity: toDecimal(it.quantity).toNumber(),
        unitPrice: money(it.unitPrice).toFixed(2),
        additions: money(it.additions).toFixed(2),
        total: money(it.total).toFixed(2),
        customization: it.customizationJson,
        notes: it.notes,
      })),
      company: {
        name: settings?.businessName || settings?.company?.name || 'Loja',
        slug: settings?.publicMenuSlug ?? null,
        whatsappNumber: settings?.whatsappNumber ?? null,
        contactPhone: settings?.contactPhone ?? null,
        address: settings?.publicAddress || settings?.address || null,
      },
    };
  }
}
