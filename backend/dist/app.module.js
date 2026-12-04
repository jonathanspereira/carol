"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const config_1 = require("@nestjs/config");
const throttler_1 = require("@nestjs/throttler");
const configuration_1 = __importDefault(require("./config/configuration"));
const prisma_module_1 = require("./database/prisma.module");
const jwt_auth_guard_1 = require("./common/guards/jwt-auth.guard");
const permissions_guard_1 = require("./common/guards/permissions.guard");
const roles_guard_1 = require("./common/guards/roles.guard");
const transform_interceptor_1 = require("./common/interceptors/transform.interceptor");
const logging_interceptor_1 = require("./common/interceptors/logging.interceptor");
const auth_module_1 = require("./modules/auth/auth.module");
const companies_module_1 = require("./modules/companies/companies.module");
const users_module_1 = require("./modules/users/users.module");
const roles_module_1 = require("./modules/roles/roles.module");
const permissions_module_1 = require("./modules/permissions/permissions.module");
const customers_module_1 = require("./modules/customers/customers.module");
const categories_module_1 = require("./modules/categories/categories.module");
const products_module_1 = require("./modules/products/products.module");
const ingredients_module_1 = require("./modules/ingredients/ingredients.module");
const recipes_module_1 = require("./modules/recipes/recipes.module");
const pricing_module_1 = require("./modules/pricing/pricing.module");
const combos_module_1 = require("./modules/combos/combos.module");
const orders_module_1 = require("./modules/orders/orders.module");
const payments_module_1 = require("./modules/payments/payments.module");
const cash_register_module_1 = require("./modules/cash-register/cash-register.module");
const inventory_module_1 = require("./modules/inventory/inventory.module");
const financial_module_1 = require("./modules/financial/financial.module");
const reports_module_1 = require("./modules/reports/reports.module");
const deliveries_module_1 = require("./modules/deliveries/deliveries.module");
const settings_module_1 = require("./modules/settings/settings.module");
const audit_module_1 = require("./modules/audit/audit.module");
const health_module_1 = require("./modules/health/health.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [config_1.ConfigModule.forRoot({ isGlobal: true, load: [configuration_1.default], envFilePath: ['.env', '../../.env'] }), throttler_1.ThrottlerModule.forRootAsync({ useFactory: (c) => [{ ttl: c.get('throttle.ttlMs') ?? 60000, limit: c.get('throttle.limit') ?? 120 }], inject: [config_1.ConfigService] }), prisma_module_1.PrismaModule, audit_module_1.AuditModule, auth_module_1.AuthModule, companies_module_1.CompaniesModule, users_module_1.UsersModule, roles_module_1.RolesModule, permissions_module_1.PermissionsModule, customers_module_1.CustomersModule, categories_module_1.CategoriesModule, products_module_1.ProductsModule, ingredients_module_1.IngredientsModule, recipes_module_1.RecipesModule, pricing_module_1.PricingModule, combos_module_1.CombosModule, orders_module_1.OrdersModule, payments_module_1.PaymentsModule, cash_register_module_1.CashRegisterModule, inventory_module_1.InventoryModule, financial_module_1.FinancialModule, reports_module_1.ReportsModule, deliveries_module_1.DeliveriesModule, settings_module_1.SettingsModule, health_module_1.HealthModule],
        providers: [{ provide: core_1.APP_GUARD, useClass: jwt_auth_guard_1.JwtAuthGuard }, { provide: core_1.APP_GUARD, useClass: roles_guard_1.RolesGuard }, { provide: core_1.APP_GUARD, useClass: permissions_guard_1.PermissionsGuard }, { provide: core_1.APP_GUARD, useClass: throttler_1.ThrottlerGuard }, { provide: core_1.APP_INTERCEPTOR, useClass: logging_interceptor_1.LoggingInterceptor }, { provide: core_1.APP_INTERCEPTOR, useClass: transform_interceptor_1.TransformInterceptor }]
    })
], AppModule);
//# sourceMappingURL=app.module.js.map