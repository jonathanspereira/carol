import { Controller, Get, Module } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Public } from '../../common/decorators/public.decorator';

@Controller('health')
class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async health() {
    let db = false;
    try { await this.prisma.$queryRaw`SELECT 1`; db = true; } catch { db = false; }
    return { status: db ? 'ok' : 'degraded', db, timestamp: new Date().toISOString(), uptime: process.uptime() };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
