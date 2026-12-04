import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@ApiTags('audit')
@Controller('audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  @RequirePermissions('audit.view')
  list(@CurrentTenant() companyId: string, @Query('entityType') entityType?: string, @Query('take') take?: string) {
    return this.prisma.auditLog.findMany({ where: { companyId, ...(entityType ? { entityType } : {}) }, orderBy: { createdAt: 'desc' }, take: Math.min(200, Number(take) || 100) });
  }
}
