// ============================================================================
// Granular permissions (backend-enforced). Stored in Permission table; seeded.
// ============================================================================

export const PERMISSIONS = [
  // Orders
  'orders.create',
  'orders.view',
  'orders.edit',
  'orders.cancel',
  // Cash register
  'cash.open',
  'cash.close',
  'cash.adjust',
  'cash.view',
  // Products
  'products.create',
  'products.view',
  'products.edit',
  'products.delete',
  // Ingredients / inventory
  'ingredients.manage',
  'inventory.manage',
  'inventory.view',
  // Recipes / pricing / combos
  'recipes.manage',
  'pricing.view',
  'pricing.manage',
  'combos.manage',
  // Payments
  'payments.view',
  'payments.create',
  'payments.refund',
  // Financial
  'financial.view',
  'financial.manage',
  'expenses.manage',
  'investments.manage',
  // Reports
  'reports.view',
  'reports.export',
  // Users / settings
  'users.manage',
  'roles.manage',
  'settings.manage',
  'settings.view',
  // Customers
  'customers.view',
  'customers.manage',
  // Audit
  'audit.view'
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = [
  'OWNER',
  'ADMIN',
  'MANAGER',
  'CASHIER',
  'ATTENDANT',
  'PRODUCTION',
  'FINANCIAL'
] as const;

export type RoleSlug = (typeof ROLES)[number];

// Role -> default permissions matrix (seeded per company; editable at runtime).
export const ROLE_PERMISSIONS: Record<RoleSlug, Permission[]> = {
  OWNER: [...PERMISSIONS],
  ADMIN: PERMISSIONS.filter((p) => p !== 'roles.manage' || true) as Permission[],
  MANAGER: PERMISSIONS.filter(
    (p) => !['users.manage', 'roles.manage', 'settings.manage'].includes(p)
  ) as Permission[],
  CASHIER: [
    'orders.create',
    'orders.view',
    'orders.edit',
    'orders.cancel',
    'cash.open',
    'cash.close',
    'cash.view',
    'payments.view',
    'payments.create',
    'products.view',
    'customers.view',
    'customers.manage'
  ],
  ATTENDANT: ['orders.create', 'orders.view', 'orders.edit', 'products.view', 'customers.view', 'customers.manage'],
  PRODUCTION: ['orders.view', 'orders.edit', 'inventory.view', 'products.view'],
  FINANCIAL: [
    'financial.view',
    'financial.manage',
    'expenses.manage',
    'investments.manage',
    'reports.view',
    'reports.export',
    'payments.view',
    'cash.view',
    'orders.view'
  ]
};
