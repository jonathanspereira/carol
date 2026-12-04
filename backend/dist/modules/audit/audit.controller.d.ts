import { PrismaService } from '../../database/prisma.service';
export declare class AuditController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(companyId: string, entityType?: string, take?: string): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        companyId: string | null;
        userId: string | null;
        action: string;
        entityType: string;
        entityId: string | null;
        beforeJson: import("@prisma/client/runtime/library").JsonValue | null;
        afterJson: import("@prisma/client/runtime/library").JsonValue | null;
        ip: string | null;
        createdAt: Date;
    }[]>;
}
