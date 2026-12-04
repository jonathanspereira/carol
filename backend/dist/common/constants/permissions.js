"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLE_PERMISSIONS = exports.ROLES = exports.PERMISSIONS = void 0;
exports.PERMISSIONS = ['orders.create', 'orders.view', 'orders.edit', 'orders.cancel', 'cash.open', 'cash.close', 'cash.adjust', 'cash.view', 'products.create', 'products.view', 'products.edit', 'products.delete', 'ingredients.manage', 'inventory.manage', 'inventory.view', 'recipes.manage', 'pricing.view', 'pricing.manage', 'combos.manage', 'payments.view', 'payments.create', 'payments.refund', 'financial.view', 'financial.manage', 'expenses.manage', 'investments.manage', 'reports.view', 'reports.export', 'users.manage', 'roles.manage', 'settings.manage', 'settings.view', 'customers.view', 'customers.manage', 'audit.view'];
exports.ROLES = ['OWNER', 'ADMIN', 'MANAGER', 'CASHIER', 'ATTENDANT', 'PRODUCTION', 'FINANCIAL'];
exports.ROLE_PERMISSIONS = {
    OWNER: [...exports.PERMISSIONS],
    ADMIN: [...exports.PERMISSIONS],
    MANAGER: exports.PERMISSIONS.filter((p) => !['users.manage', 'roles.manage', 'settings.manage'].includes(p)),
    CASHIER: ['orders.create', 'orders.view', 'orders.edit', 'orders.cancel', 'cash.open', 'cash.close', 'cash.view', 'payments.view', 'payments.create', 'products.view', 'customers.view', 'customers.manage'],
    ATTENDANT: ['orders.create', 'orders.view', 'orders.edit', 'products.view', 'customers.view', 'customers.manage'],
    PRODUCTION: ['orders.view', 'orders.edit', 'inventory.view', 'products.view'],
    FINANCIAL: ['financial.view', 'financial.manage', 'expenses.manage', 'investments.manage', 'reports.view', 'reports.export', 'payments.view', 'cash.view', 'orders.view']
};
//# sourceMappingURL=permissions.js.map