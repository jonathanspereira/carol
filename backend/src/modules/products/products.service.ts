import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ProductCostService } from '../pricing/services/product-cost.service';
import { money } from '../../common/utils/money';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, private readonly cost: ProductCostService) {}

  async recomputeCost(companyId: string, productId: string): Promise<void> {
    const product = await this.prisma.product.findFirst({ where: { id: productId, companyId } });
    if (!product) return;
    const recipe = await this.prisma.recipe.findFirst({
      where: { productId, companyId },
      include: { items: { include: { ingredient: true } } },
    });
    const settings = await this.prisma.companySettings.findUnique({ where: { companyId } });
    let ingredientCost = money(product.costPrice);
    let packagingCost = money(0);
    let laborCost = money(0);
    let totalCost = money(product.costPrice);
    if (recipe) {
      const breakdown = this.cost.computeCostBreakdown({
        yieldQuantity: recipe.yieldQuantity,
        items: recipe.items.map((item) => ({
          quantity: item.quantity,
          unitCost: item.ingredient.averageCost,
          wasteFactorPercent: item.wasteFactorPercent,
        })),
        packagingCost: recipe.packagingCost,
        preparationTimeMinutes: recipe.preparationTimeMinutes > 0 ? recipe.preparationTimeMinutes : undefined,
        laborCost: recipe.laborCost,
        desiredMonthlyProLabore: settings?.desiredMonthlyProLabore ?? 0,
        monthlyWorkingHours: settings?.monthlyWorkingHours ?? 220,
        profitMarginPercent: product.profitMarginPercent,
        fixedExpensePercent: settings?.fixedCostAllocationPercent ?? 0,
        taxPercent: settings?.taxRatePercent ?? 0,
      });
      ingredientCost = breakdown.ingredientCost;
      packagingCost = breakdown.packagingCost;
      laborCost = breakdown.laborCost;
      totalCost = breakdown.totalCost;
    }
    await this.prisma.product.updateMany({
      where: { id: productId, companyId },
      data: { ingredientCost, packagingCost, laborCost, indirectCost: money(0), totalCost },
    });
  }
}
