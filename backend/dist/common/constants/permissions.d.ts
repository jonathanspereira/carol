export declare const PERMISSIONS: readonly ["orders.create", "orders.view", "orders.edit", "orders.cancel", "cash.open", "cash.close", "cash.adjust", "cash.view", "products.create", "products.view", "products.edit", "products.delete", "ingredients.manage", "inventory.manage", "inventory.view", "recipes.manage", "pricing.view", "pricing.manage", "combos.manage", "payments.view", "payments.create", "payments.refund", "financial.view", "financial.manage", "expenses.manage", "investments.manage", "reports.view", "reports.export", "users.manage", "roles.manage", "settings.manage", "settings.view", "customers.view", "customers.manage", "audit.view"];
export type Permission = (typeof PERMISSIONS)[number];
export declare const ROLES: readonly ["OWNER", "ADMIN", "MANAGER", "CASHIER", "ATTENDANT", "PRODUCTION", "FINANCIAL"];
export type RoleSlug = (typeof ROLES)[number];
export declare const ROLE_PERMISSIONS: Record<RoleSlug, Permission[]>;
