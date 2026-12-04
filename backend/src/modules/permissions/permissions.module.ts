import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';

@ApiTags('permissions')
@Controller('permissions')
class PermissionsController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  list() {
    return this.prisma.permission.findMany({ orderBy: { key: 'asc' } });
  }
}

@Module({ controllers: [PermissionsController] })
export class PermissionsModule {}
