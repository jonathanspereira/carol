import { PrismaService } from '../../database/prisma.service';
import { ProductCostService } from '../pricing/services/product-cost.service';
export declare class ProductsService {
    private readonly prisma;
    private readonly cost;
    constructor(prisma: PrismaService, cost: ProductCostService);
    recomputeCost(companyId: string, productId: string): Promise<void>;
}
