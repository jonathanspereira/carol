import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ProductCostService } from '../pricing/services/product-cost.service';
import { money } from '../../common/utils/money';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, private readonly cost: ProductCostService) {}

  /** Recompute cached cost breakdown from recipe + company costing settings. */
  async recomputeCost(companyId: string, productId: string): Promise<void> {
    const product = await this.prisma.product.findFirst({ where: { id: productId, companyId } });
    if (!product) return;
    const recipe = await this.prisma.recipe.findFirst({ where: { productId, companyId }, include: { items: { include: { ingredient: true } } } });
    const settings = await this.prisma.companySettings.findUnique({ where: { companyId } });

    let ingredientCost = money(product.costPrice); // manual cost fallback
    let packagingCost = money(0);
    let laborCost = money(0);
    let indirectCost = money(0);
    let totalCost = money(product.costPrice);

    if (recipe) {
      const breakdown = this.cost.computeCostBreakdown({
        yieldQuantity: recipe.yieldQuantity,
        items: recipe.items.map((i) => ({ quantity: i.quantity, unitCost: i.ingredient.averageCost, wasteFactorPercent: i.wasteFactorPercent })),
        laborCost: recipe.laborCost,
        packagingCost: recipe.packagingCost,
        indirectCost: recipe.indirectCost,
        indirectCostPercent: settings?.indirectCostPercent ?? 0,
        fixedCostAllocation: settings?.fixedCostAllocationPercent ? money(product.costPrice).times(settings.fixedCostAllocationPercent).div(100) : 0,
        profitMarginPercent: product.profitMarginPercent
      });
      ingredientCost = breakdown.ingredientCost;
      packagingCost = breakdown.packagingCost;
      laborCost = breakdown.laborCost;
      indirectCost = breakdown.indirectCost;
      totalCost = breakdown.totalCost;
    }

    await this.prisma.product.update({
      where: { id: productId },
      data: { ingredientCost, packagingCost, laborCost, indirectCost, totalCost }
    });
  }
}
