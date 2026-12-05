import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { OrderPricingService } from '../../pricing/services/order-pricing.service';
import { HalfAndHalfPricingService } from '../../pricing/services/half-and-half-pricing.service';
import { InventoryDeductionService } from '../../inventory/services/inventory-deduction.service';
import { CreateOrderDto } from '../dto/order.dto';
export declare class OrderService {
    private readonly prisma;
    private readonly pricing;
    private readonly halfAndHalf;
    private readonly inventory;
    private readonly audit;
    constructor(prisma: PrismaService, pricing: OrderPricingService, halfAndHalf: HalfAndHalfPricingService, inventory: InventoryDeductionService, audit: AuditService);
    create(companyId: string, userId: string, dto: CreateOrderDto): Promise<unknown>;
    setStatus(companyId: string, userId: string, id: string, status: string): Promise<unknown>;
    updateOrder(companyId: string, userId: string, id: string, dto: Partial<CreateOrderDto> & {
        orderDiscountType?: 'VALUE' | 'PERCENT';
    }): Promise<unknown>;
    duplicate(companyId: string, userId: string, id: string): Promise<unknown>;
    get(companyId: string, id: string): Promise<unknown>;
    private priceItem;
    applyInventoryDeduction(companyId: string, orderId: string, operatorId?: string): Promise<void>;
    reverseInventory(companyId: string, orderId: string, operatorId?: string): Promise<void>;
    private nextOrderNumber;
}
