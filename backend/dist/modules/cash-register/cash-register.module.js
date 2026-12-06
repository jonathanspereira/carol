"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CashRegisterModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const audit_service_1 = require("../audit/audit.service");
const cash_reconciliation_service_1 = require("./services/cash-reconciliation.service");
const money_1 = require("../../common/utils/money");
class OpenCashDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], OpenCashDto.prototype, "cashRegisterId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], OpenCashDto.prototype, "openingBalance", void 0);
class CloseCashDto {
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CloseCashDto.prototype, "actualClosingBalance", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CloseCashDto.prototype, "closingNotes", void 0);
class MovementDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MovementDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], MovementDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MovementDto.prototype, "description", void 0);
let CashRegisterController = class CashRegisterController {
    constructor(prisma, recon, audit) {
        this.prisma = prisma;
        this.recon = recon;
        this.audit = audit;
    }
    async current(companyId) { const s = await this.prisma.cashSession.findFirst({ where: { companyId, status: 'OPEN' }, orderBy: { openedAt: 'desc' }, include: { cashRegister: true } }); if (!s)
        return { status: 'CASH_CLOSED', session: null }; return { status: 'CASH_OPEN', session: s, openedAt: s.openedAt, operatorId: s.operatorId }; }
    registers(companyId) { return this.prisma.cashRegister.findMany({ where: { companyId, status: 'ACTIVE' } }); }
    sessions(companyId, take) { return this.prisma.cashSession.findMany({ where: { companyId }, orderBy: { openedAt: 'desc' }, take: Math.min(100, Number(take) || 50) }); }
    movements(companyId, id) { return this.prisma.cashMovement.findMany({ where: { companyId, cashSessionId: id }, orderBy: { occurredAt: 'asc' } }); }
    async open(companyId, user, dto) { if (dto.openingBalance < 0)
        throw new common_1.BadRequestException('Saldo inicial inválido'); const register = dto.cashRegisterId ? await this.prisma.cashRegister.findFirstOrThrow({ where: { id: dto.cashRegisterId, companyId } }) : await this.prisma.cashRegister.findFirst({ where: { companyId, status: 'ACTIVE' } }); if (!register)
        throw new common_1.BadRequestException('Nenhum caixa cadastrado'); if (!register.allowMultipleSessions) {
        const open = await this.prisma.cashSession.findFirst({ where: { companyId, cashRegisterId: register.id, status: 'OPEN' } });
        if (open)
            throw new common_1.BadRequestException('Já existe uma sessão de caixa aberta neste caixa');
    } const session = await this.prisma.$transaction(async (tx) => { const s = await tx.cashSession.create({ data: { companyId, cashRegisterId: register.id, operatorId: user.userId, openingBalance: (0, money_1.money)(dto.openingBalance) } }); await tx.cashMovement.create({ data: { companyId, cashSessionId: s.id, type: 'OPENING', amount: (0, money_1.money)(dto.openingBalance), description: 'Abertura de caixa', operatorId: user.userId } }); return s; }); await this.audit.record({ companyId, userId: user.userId, action: 'cash.open', entityType: 'CashSession', entityId: session.id, after: { openingBalance: dto.openingBalance } }); return session; }
    async summary(companyId, id) { return this.receiptsByMethod(companyId, id); }
    async receiptsByMethod(companyId, sessionId) {
        const payments = await this.prisma.payment.findMany({ where: { companyId, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, OR: [{ cashSessionId: sessionId }, { order: { cashSessionId: sessionId } }] }, select: { method: true, amount: true, feeAmount: true, netAmount: true } });
        const agg = new Map();
        for (const p of payments) {
            const k = p.method;
            const cur = agg.get(k) ?? { method: k, gross: 0, fee: 0, net: 0, count: 0 };
            cur.gross += Number(p.amount);
            cur.fee += Number(p.feeAmount);
            cur.net += Number(p.netAmount);
            cur.count += 1;
            agg.set(k, cur);
        }
        const byMethod = [...agg.values()].map((x) => ({ ...x, gross: x.gross.toFixed(2), fee: x.fee.toFixed(2), net: x.net.toFixed(2) }));
        const totals = payments.reduce((a, p) => ({ gross: a.gross + Number(p.amount), fee: a.fee + Number(p.feeAmount), net: a.net + Number(p.netAmount) }), { gross: 0, fee: 0, net: 0 });
        return { byMethod, totals: { gross: totals.gross.toFixed(2), fee: totals.fee.toFixed(2), net: totals.net.toFixed(2) } };
    }
    async movement(companyId, user, id, dto) { const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } }); if (!session)
        throw new common_1.BadRequestException('Sessão de caixa não está aberta'); const amount = (0, money_1.toDecimal)(dto.amount); const signed = dto.type === 'WITHDRAWAL' ? amount.neg() : amount; const m = await this.prisma.cashMovement.create({ data: { companyId, cashSessionId: id, type: dto.type, amount: signed, description: dto.description, operatorId: user.userId } }); await this.audit.record({ companyId, userId: user.userId, action: `cash.${dto.type.toLowerCase()}`, entityType: 'CashMovement', entityId: m.id, after: { amount: signed } }); return m; }
    async close(companyId, user, id, dto) { const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } }); if (!session)
        throw new common_1.BadRequestException('Sessão de caixa não está aberta'); const movements = await this.prisma.cashMovement.findMany({ where: { companyId, cashSessionId: id } }); const result = this.recon.reconcile(session.openingBalance, movements.map((m) => ({ type: m.type, amount: m.amount })), dto.actualClosingBalance); const closed = await this.prisma.$transaction(async (tx) => { await tx.cashMovement.create({ data: { companyId, cashSessionId: id, type: 'CLOSING', amount: (0, money_1.money)(dto.actualClosingBalance), description: 'Fechamento de caixa', operatorId: user.userId } }); return tx.cashSession.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date(), expectedClosingBalance: result.expectedClosingBalance, actualClosingBalance: result.actualClosingBalance, difference: result.difference, closingNotes: dto.closingNotes, closedBy: user.userId } }); }); const receipts = await this.receiptsByMethod(companyId, id); await this.audit.record({ companyId, userId: user.userId, action: 'cash.close', entityType: 'CashSession', entityId: id, after: result }); return { session: closed, reconciliation: result, receipts }; }
};
__decorate([
    (0, common_1.Get)('current'),
    (0, permissions_decorator_1.RequirePermissions)('cash.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CashRegisterController.prototype, "current", null);
__decorate([
    (0, common_1.Get)('registers'),
    (0, permissions_decorator_1.RequirePermissions)('cash.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], CashRegisterController.prototype, "registers", null);
__decorate([
    (0, common_1.Get)('sessions'),
    (0, permissions_decorator_1.RequirePermissions)('cash.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], CashRegisterController.prototype, "sessions", null);
__decorate([
    (0, common_1.Get)('sessions/:id/movements'),
    (0, permissions_decorator_1.RequirePermissions)('cash.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], CashRegisterController.prototype, "movements", null);
__decorate([
    (0, common_1.Post)('open'),
    (0, permissions_decorator_1.RequirePermissions)('cash.open'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, OpenCashDto]),
    __metadata("design:returntype", Promise)
], CashRegisterController.prototype, "open", null);
__decorate([
    (0, common_1.Get)(':id/summary'),
    (0, permissions_decorator_1.RequirePermissions)('cash.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], CashRegisterController.prototype, "summary", null);
__decorate([
    (0, common_1.Post)(':id/movement'),
    (0, permissions_decorator_1.RequirePermissions)('cash.adjust'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('id')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, MovementDto]),
    __metadata("design:returntype", Promise)
], CashRegisterController.prototype, "movement", null);
__decorate([
    (0, common_1.Post)(':id/close'),
    (0, permissions_decorator_1.RequirePermissions)('cash.close'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('id')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, CloseCashDto]),
    __metadata("design:returntype", Promise)
], CashRegisterController.prototype, "close", null);
CashRegisterController = __decorate([
    (0, swagger_1.ApiTags)('cash-register'),
    (0, common_1.Controller)('cash-register'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, cash_reconciliation_service_1.CashReconciliationService, audit_service_1.AuditService])
], CashRegisterController);
let CashRegisterModule = class CashRegisterModule {
};
exports.CashRegisterModule = CashRegisterModule;
exports.CashRegisterModule = CashRegisterModule = __decorate([
    (0, common_1.Module)({ controllers: [CashRegisterController], providers: [cash_reconciliation_service_1.CashReconciliationService], exports: [cash_reconciliation_service_1.CashReconciliationService] })
], CashRegisterModule);
//# sourceMappingURL=cash-register.module.js.map