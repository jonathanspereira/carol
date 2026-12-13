import { BadRequestException } from '@nestjs/common';
import Decimal from 'decimal.js';
import { OrderService } from '../order.service';
import { OrderPricingService } from '../../../pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../../../pricing/services/half-and-half-pricing.service';
import { InventoryDeductionService } from '../../../inventory/services/inventory-deduction.service';
import { AuditService } from '../../../audit/audit.service';

function make(prisma: unknown): OrderService { return new OrderService(prisma as never, new OrderPricingService(), new HalfAndHalfPricingService(), new InventoryDeductionService(), new AuditService(prisma as never)); }

describe('Coupon resolution', () => {
  it('null when no code', async () => { expect(await make({}).resolveCoupon('c1')).toBeNull(); expect(await make({}).resolveCoupon('c1', '   ')).toBeNull(); });

  it('normalizes code, scopes by companyId, validates active + expiry', async () => {
    let captured: unknown;
    const prisma: { coupon: { findFirst: (args: unknown) => Promise<unknown> } } = {
      coupon: { findFirst: async (args: unknown) => { captured = args; return { id: 'cp1', code: 'PROMO10', active: true, type: 'PERCENT', value: { toString: () => '10' }, expiresAt: null }; } },
    };
    const r = await make(prisma).resolveCoupon('comp-1', ' promo10 ');
    expect((captured as { where: { companyId: string; code: string } }).where).toEqual({ companyId: 'comp-1', code: 'PROMO10' });
    expect(r?.id).toBe('cp1'); expect(r?.type).toBe('PERCENT'); expect(r?.value).toBe(10);
  });

  it('rejects invalid/inactive/expired', async () => { await expect(make({ coupon: { findFirst: async () => null } }).resolveCoupon('c', 'X')).rejects.toThrow(BadRequestException); await expect(make({ coupon: { findFirst: async () => ({ id: 'x', active: false, expiresAt: null }) } }).resolveCoupon('c', 'X')).rejects.toThrow(BadRequestException); await expect(make({ coupon: { findFirst: async () => ({ id: 'x', active: true, expiresAt: new Date(Date.now() - 1000) }) } }).resolveCoupon('c', 'X')).rejects.toThrow(/expirado/); });
});


describe('OrderService create coupon + attribution persistence', () => {
  it('applies active coupon when no explicit orderDiscount; persists coupon linkage + UTM; scoped companyId', async () => { let orderData: Record<string, unknown> | undefined; const tx = { order: { create: async (a: { data: Record<string, unknown> }) => { orderData = a.data; return { id: 'o1', orderNumber: 'X', orderType: 'PICKUP', ...a.data }; } }, delivery: { create: async () => ({}) } }; const prisma = { companySettings: { findUnique: async () => ({ fixedCostAllocationPercent: 0, taxRatePercent: 0 }) }, coupon: { findFirst: async () => ({ id: 'cp1', code: 'PROMO', active: true, type: 'PERCENT', value: 10, expiresAt: null }) }, order: { findFirst: async () => null, findFirstOrThrow: async () => ({}) }, customer: { findFirstOrThrow: async () => ({}) }, $transaction: async (cb: (t: unknown) => Promise<unknown>) => cb(tx) }; const svc = make(prisma); jest.spyOn(svc, 'prepareOrderLines').mockResolvedValue({ lines: [], pricingLines: [{ unitPrice: new Decimal('30'), quantity: new Decimal('1'), discount: new Decimal('0'), additions: new Decimal('0') }], costTotal: new Decimal('5'), pricedSummaries: [] } as never); jest.spyOn(svc, 'nextOrderNumber').mockResolvedValue('AB12C'); jest.spyOn(svc as unknown as { applyInventoryDeduction: () => Promise<void> }, 'applyInventoryDeduction').mockResolvedValue(undefined); await svc.create('comp-1', 'user-1', { items: [{ productId: 'p', quantity: 1 }], couponCode: 'promo', utmSource: 'instagram', utmCampaign: 'natal' }); expect(orderData!.couponId).toBe('cp1'); expect(orderData!.couponCode).toBe('PROMO'); expect((orderData!.couponDiscountAmount as { toFixed: (n: number) => string }).toFixed(2)).toBe('3.00'); expect((orderData!.total as { toFixed: (n: number) => string }).toFixed(2)).toBe('27.00'); expect(orderData!.utmSource).toBe('instagram'); expect(orderData!.utmCampaign).toBe('natal'); });
});
