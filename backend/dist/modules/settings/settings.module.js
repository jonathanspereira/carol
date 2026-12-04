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
exports.SettingsModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
let SettingsController = class SettingsController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    get(companyId) { return this.prisma.companySettings.upsert({ where: { companyId }, update: {}, create: { companyId } }); }
    async update(companyId, body) { const allowed = ['businessName', 'cnpj', 'email', 'address', 'logoUrl', 'currency', 'timezone', 'locale', 'taxRatePercent', 'defaultProfitMarginPercent', 'indirectCostPercent', 'fixedCostAllocationPercent', 'gasElectricityAllocation', 'gasElectricityAllocationMode', 'laborCostPercent', 'orderNumberPrefix', 'deductInventoryOnStatus', 'allowNegativeStock', 'businessHoursJson', 'paymentMethodsJson']; const data = {}; for (const k of allowed)
        if (body[k] !== undefined)
            data[k] = body[k]; return this.prisma.companySettings.upsert({ where: { companyId }, update: data, create: { companyId, ...data } }); }
    cardFees(companyId) { return this.prisma.cardFeeConfiguration.findMany({ where: { companyId }, orderBy: [{ method: 'asc' }, { installments: 'asc' }] }); }
    async upsertCardFee(companyId, body) { const data = { companyId, method: body.method, cardType: body.cardType, installments: body.installments, percentageFee: body.percentageFee, fixedFee: body.fixedFee, active: body.active ?? true }; if (body.id) {
        await this.prisma.cardFeeConfiguration.findFirstOrThrow({ where: { id: body.id, companyId } });
        return this.prisma.cardFeeConfiguration.update({ where: { id: body.id }, data });
    } return this.prisma.cardFeeConfiguration.create({ data }); }
};
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.RequirePermissions)('settings.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SettingsController.prototype, "get", null);
__decorate([
    (0, common_1.Patch)(),
    (0, permissions_decorator_1.RequirePermissions)('settings.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], SettingsController.prototype, "update", null);
__decorate([
    (0, common_1.Get)('card-fees'),
    (0, permissions_decorator_1.RequirePermissions)('settings.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SettingsController.prototype, "cardFees", null);
__decorate([
    (0, common_1.Put)('card-fees'),
    (0, permissions_decorator_1.RequirePermissions)('settings.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], SettingsController.prototype, "upsertCardFee", null);
SettingsController = __decorate([
    (0, swagger_1.ApiTags)('settings'),
    (0, common_1.Controller)('settings'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SettingsController);
let SettingsModule = class SettingsModule {
};
exports.SettingsModule = SettingsModule;
exports.SettingsModule = SettingsModule = __decorate([
    (0, common_1.Module)({ controllers: [SettingsController] })
], SettingsModule);
//# sourceMappingURL=settings.module.js.map