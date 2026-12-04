import { Controller, Get, Module, Patch, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('companies')
@Controller('companies')
class CompaniesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  me(@CurrentTenant() companyId: string) {
    return this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, include: { settings: true } });
  }

  @Patch('me')
  @RequirePermissions('settings.manage')
  async update(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    // companyId always from verified context; never trust body
    const allowed: Record<string, unknown> = {};
    for (const k of ['name', 'email', 'timezone', 'currency'] as const) {
      if (typeof body[k] === 'string') allowed[k] = body[k];
    }
    return this.prisma.company.update({ where: { id: companyId }, data: allowed });
  }
}

@Module({ controllers: [CompaniesController] })
export class CompaniesModule {}
