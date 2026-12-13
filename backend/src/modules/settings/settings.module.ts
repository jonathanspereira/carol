import { BadRequestException, Body, ConflictException, Controller, Get, Module, Patch, Put, Query, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { UpdateSettingsDto, normalizePublicSlug, validatePublicSlugOrThrow } from './dto/settings.dto';
import { ProductsModule } from '../products/products.module';
import { ProductsService } from '../products/products.service';


const LOCAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidLocalDate(s: string): boolean { if (!LOCAL_DATE_RE.test(s)) return false; const [y, m, d] = s.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; }

export function validateClosedDates(raw: unknown): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new BadRequestException('closedDatesJson deve ser uma lista de datas.');
  const out = new Set<string>();
  for (const item of raw) { if (typeof item !== 'string') throw new BadRequestException('Data de fechamento inválida.'); const t = item.trim(); if (!isValidLocalDate(t)) throw new BadRequestException(`Data de fechamento inválida: ${t}`); out.add(t); }
  return [...out].sort();
}

export interface DeliveryArea { name: string; fee: number }

export function validateDeliveryAreas(raw: unknown): DeliveryArea[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new BadRequestException('deliveryAreasJson deve ser uma lista de áreas.');
  const out: DeliveryArea[] = []; const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') throw new BadRequestException('Área de entrega inválida.');
    const rec = item as Record<string, unknown>;
    const name = String(rec.name ?? rec.neighborhood ?? rec.bairro ?? '').trim(); if (!name) throw new BadRequestException('Nome da área de entrega é obrigatório.'); if (name.length > 120) throw new BadRequestException('Nome da área muito longo.');
    const fee = Number(rec.fee ?? rec.taxa ?? rec.deliveryFee ?? 0); if (!Number.isFinite(fee) || fee < 0) throw new BadRequestException(`Taxa inválida para a área: ${name}`);
    const key = name.toLowerCase(); if (seen.has(key)) throw new BadRequestException(`Área duplicada: ${name}`); seen.add(key);
    out.push({ name, fee });
  }
  return out;
}

const ALLOWED_FIELDS: (keyof UpdateSettingsDto)[] = [
  'businessName', 'cnpj', 'email', 'address', 'logoUrl', 'currency', 'timezone', 'locale',
  'taxRatePercent', 'defaultProfitMarginPercent', 'indirectCostPercent', 'fixedCostAllocationPercent',
  'gasElectricityAllocation', 'gasElectricityAllocationMode', 'laborCostPercent', 'desiredMonthlyProLabore', 'monthlyWorkingHours', 'orderNumberPrefix',
  'deductInventoryOnStatus', 'allowNegativeStock', 'businessHoursJson', 'closedDatesJson', 'paymentMethodsJson',
  'publicMenuEnabled', 'publicMenuSlug', 'bannerUrl', 'publicDescription', 'contactPhone',
  'whatsappNumber', 'publicAddress', 'deliveryEnabled', 'pickupEnabled', 'minimumOrderAmount',
  'defaultDeliveryFee', 'freeDeliveryThreshold', 'estimatedPrepMinutes', 'acceptingPublicOrders',
  'deliveryAreasJson', 'pixKey', 'pixMerchantName', 'pixMerchantCity',
];

@ApiTags('settings')
@Controller('settings')
class SettingsController {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

  @Get('store-status')
  @RequirePermissions('settings.manage')
  async getStoreStatus(@CurrentTenant() companyId: string) {
    const settings = await this.prisma.companySettings.upsert({ where: { companyId }, update: {}, create: { companyId }, select: { storePaused: true, storePausedAt: true, storePausedBy: true, storePauseReason: true } });
    return { paused: settings.storePaused, pausedAt: settings.storePausedAt, pausedBy: settings.storePausedBy, reason: settings.storePauseReason };
  }

  @Patch('store-status')
  @RequirePermissions('settings.manage')
  async updateStoreStatus(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() body: { paused?: boolean; reason?: string }) {
    if (typeof body.paused !== 'boolean') throw new BadRequestException('Informe se a loja deve ficar pausada.');
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length > 300) throw new BadRequestException('O motivo deve ter no máximo 300 caracteres.');
    const before = await this.prisma.companySettings.upsert({ where: { companyId }, update: {}, create: { companyId } });
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.companySettings.update({
        where: { companyId },
        data: { storePaused: body.paused, storePausedAt: body.paused ? new Date() : null, storePausedBy: body.paused ? user.userId : null, storePauseReason: body.paused ? (reason || null) : null },
        select: { storePaused: true, storePausedAt: true, storePausedBy: true, storePauseReason: true },
      });
      await tx.auditLog.create({
        data: {
          companyId, userId: user.userId, action: body.paused ? 'store.pause' : 'store.resume',
          entityType: 'CompanySettings', entityId: companyId,
          beforeJson: { paused: before.storePaused, pausedAt: before.storePausedAt?.toISOString() ?? null, reason: before.storePauseReason },
          afterJson: { paused: next.storePaused, pausedAt: next.storePausedAt?.toISOString() ?? null, pausedBy: next.storePausedBy, reason: next.storePauseReason },
        },
      });
      return next;
    });
    return { paused: updated.storePaused, pausedAt: updated.storePausedAt, pausedBy: updated.storePausedBy, reason: updated.storePauseReason };
  }


  @Post('upload-image')
  @RequirePermissions('settings.manage')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadImage(@UploadedFile() file?: { buffer: Buffer; mimetype: string; size: number }) {
    if (!file) throw new BadRequestException('Selecione uma imagem para enviar.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      throw new BadRequestException('Formato inválido. Envie JPG, PNG ou WEBP.');
    }
    if (file.size > 5 * 1024 * 1024) throw new BadRequestException('A imagem deve ter no máximo 5 MB.');
    return { imageUrl: `data:${file.mimetype};base64,${file.buffer.toString('base64')}` };
  }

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

    if (body.closedDatesJson !== undefined) data.closedDatesJson = validateClosedDates(body.closedDatesJson);
    if (body.deliveryAreasJson !== undefined) data.deliveryAreasJson = validateDeliveryAreas(body.deliveryAreasJson);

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
      const updated = await this.prisma.companySettings.upsert({ where: { companyId }, update: data as never, create: { companyId, ...data } as never });
      if (body.desiredMonthlyProLabore !== undefined || body.monthlyWorkingHours !== undefined) {
        const products = await this.prisma.product.findMany({ where: { companyId, deletedAt: null }, select: { id: true } });
        await Promise.all(products.map((product) => this.products.recomputeCost(companyId, product.id)));
      }
      return updated;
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

@Module({ imports: [ProductsModule], controllers: [SettingsController] })
export class SettingsModule {}
