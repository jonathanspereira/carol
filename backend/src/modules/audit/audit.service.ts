import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface AuditEntry {
  companyId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          companyId: entry.companyId ?? null,
          userId: entry.userId ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          beforeJson: entry.before === undefined ? undefined : (entry.before as object),
          afterJson: entry.after === undefined ? undefined : (entry.after as object),
          ip: entry.ip ?? null
        }
      });
    } catch (err) {
      // Audit must never break the business operation, but must not be silently ignored.
      this.logger.error(`Failed to write audit log: ${(err as Error).message}`);
    }
  }
}
