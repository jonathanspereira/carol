import { BadRequestException, Body, ConflictException, Controller, Get, Module, Patch, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { UpdateSettingsDto, normalizePublicSlug, validatePublicSlugOrThrow } from './dto/settings.dto';

const ALLOWED_FIELDS: (keyof UpdateSettingsDto)[] = [
  'businessName', 'cnpj', 'email', 'address', 'logoUrl', 'currency', 'timezone', 'locale',
  'taxRatePercent', 'defaultProfitMarginPercent', 'indirectCostPercent', 'fixedCostAllocationPercent',
  'gasElectricityAllocation', 'gasElectricityAllocationMode', 'laborCostPercent', 'orderNumberPrefix',
  'deductInventoryOnStatus', 'allowNegativeStock', 'businessHoursJson', 'paymentMethodsJson',
  'publicMenuEnabled', 'publicMenuSlug', 'bannerUrl', 'publicDescription', 'contactPhone',
  'whatsappNumber', 'publicAddress', 'deliveryEnabled', 'pickupEnabled', 'minimumOrderAmount',
  'defaultDeliveryFee', 'freeDeliveryThreshold', 'estimatedPrepMinutes', 'acceptingPublicOrders',
];

@ApiTags('settings')
@Controller('settings')
class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('settings.view')
  get(@CurrentTenant() companyId: string) {
    return this.prisma.companySettings.upsert({ where: { companyId }, update: {}, create: { companyId } });
  }

  @Get('slug-availability')
  @RequirePermissions('settings.view')
  async checkSlugAvailability(@CurrentTenant() companyId: string, @Query('slug') rawSlug = '') {
    const normalized = normalizePublicSlug(rawSlug);
    try {
      const valid = validatePublicSlugOrThrow(normalized);
      const existing = await this.prisma.companySettings.findFirst({
        where: { publicMenuSlug: valid, companyId: { not: companyId } },
        select: { id: true },
      });
      return { slug: valid, available: !existing, reason: existing ? 'Slug já está em uso' : null };
    } catch (e) {
      return {
        slug: normalized,
        available: false,
        reason: e instanceof BadRequestException ? e.message : 'Slug inválido',
      };
    }
  }

  @Patch()
  @RequirePermissions('settings.manage')
  async update(@CurrentTenant() companyId: string, @Body() body: UpdateSettingsDto) {
    const data: Record<string, unknown> = {};
    for (const k of ALLOWED_FIELDS) {
      if (body[k] !== undefined) data[k] = body[k];
    }

    if (body.publicMenuSlug !== undefined) {
      if (body.publicMenuSlug === null || body.publicMenuSlug.trim() === '') {
        data.publicMenuSlug = null;
      } else {
        const validSlug = validatePublicSlugOrThrow(body.publicMenuSlug);
        const existing = await this.prisma.companySettings.findFirst({
          where: { publicMenuSlug: validSlug, companyId: { not: companyId } },
          select: { id: true },
        });
        if (existing) throw new ConflictException('Este slug público já está em uso por outra empresa.');
        data.publicMenuSlug = validSlug;
      }
    }

    if (body.publicMenuEnabled === true) {
      // if slug explicitly provided, use its resulting value; otherwise fall back to currently persisted
      let willSlug: string | null | undefined;
      if (body.publicMenuSlug !== undefined) willSlug = (data.publicMenuSlug as string | null) ?? null;
      if (willSlug === undefined) { const current = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { publicMenuSlug: true } }); willSlug = current?.publicMenuSlug ?? null; }
      if (!willSlug) throw new BadRequestException('Configure um slug público antes de ativar o cardápio online.');
    }

    try {
      return await this.prisma.companySettings.upsert({ where: { companyId }, update: data as never, create: { companyId, ...data } as never });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Este slug público já está em uso por outra empresa.');
      throw e;
    }
  }

  @Get('card-fees')
  @RequirePermissions('settings.view')
  cardFees(@CurrentTenant() companyId: string) {
    return this.prisma.cardFeeConfiguration.findMany({ where: { companyId }, orderBy: [{ method: 'asc' }, { installments: 'asc' }] });
  }

  @Put('card-fees')
  @RequirePermissions('settings.manage')
  async upsertCardFee(
    @CurrentTenant() companyId: string,
    @Body() body: { id?: string; method: string; cardType: string; installments: number; percentageFee: number; fixedFee: number; active?: boolean },
  ) {
    const data = {
      companyId,
      method: body.method as never,
      cardType: body.cardType as never,
      installments: body.installments,
      percentageFee: body.percentageFee,
      fixedFee: body.fixedFee,
      active: body.active ?? true,
    };
    if (body.id) {
      await this.prisma.cardFeeConfiguration.findFirstOrThrow({ where: { id: body.id, companyId } });
      return this.prisma.cardFeeConfiguration.update({ where: { id: body.id }, data });
    }
    return this.prisma.cardFeeConfiguration.create({ data });
  }
}

@Module({ controllers: [SettingsController] })
export class SettingsModule {}
