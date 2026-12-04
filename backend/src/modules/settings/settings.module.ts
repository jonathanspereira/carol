import { Body, Controller, Get, Module, Patch, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@ApiTags('settings')
@Controller('settings')
class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('settings.view')
  get(@CurrentTenant() companyId: string) {
    return this.prisma.companySettings.upsert({ where: { companyId }, update: {}, create: { companyId } });
  }

  @Patch()
  @RequirePermissions('settings.manage')
  async update(@CurrentTenant() companyId: string, @Body() body: Record<string, unknown>) {
    const allowed = ['businessName','cnpj','email','address','logoUrl','currency','timezone','locale','taxRatePercent','defaultProfitMarginPercent','indirectCostPercent','fixedCostAllocationPercent','gasElectricityAllocation','gasElectricityAllocationMode','laborCostPercent','orderNumberPrefix','deductInventoryOnStatus','allowNegativeStock','businessHoursJson','paymentMethodsJson'];
    const data: Record<string, unknown> = {};
    for (const k of allowed) if (body[k] !== undefined) data[k] = body[k];
    return this.prisma.companySettings.upsert({ where: { companyId }, update: data, create: { companyId, ...data } });
  }

  // Card fee configuration
  @Get('card-fees')
  @RequirePermissions('settings.view')
  cardFees(@CurrentTenant() companyId: string) { return this.prisma.cardFeeConfiguration.findMany({ where: { companyId }, orderBy: [{ method: 'asc' }, { installments: 'asc' }] }); }

  @Put('card-fees')
  @RequirePermissions('settings.manage')
  async upsertCardFee(@CurrentTenant() companyId: string, @Body() body: { id?: string; method: string; cardType: string; installments: number; percentageFee: number; fixedFee: number; active?: boolean }) {
    const data = { companyId, method: body.method as never, cardType: body.cardType as never, installments: body.installments, percentageFee: body.percentageFee, fixedFee: body.fixedFee, active: body.active ?? true };
    if (body.id) { await this.prisma.cardFeeConfiguration.findFirstOrThrow({ where: { id: body.id, companyId } }); return this.prisma.cardFeeConfiguration.update({ where: { id: body.id }, data }); }
    return this.prisma.cardFeeConfiguration.create({ data });
  }
}

@Module({ controllers: [SettingsController] })
export class SettingsModule {}
