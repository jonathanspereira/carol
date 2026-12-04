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
export declare class AuditService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    record(e: AuditEntry): Promise<void>;
}
