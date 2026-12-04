import type { LucideIcon } from 'lucide-react';
import { LayoutDashboard, ShoppingCart, Package, Users, Carrot, ChefHat, Layers, Boxes, Wallet, CreditCard, BarChart3, Settings, UserCog, BookOpen, Receipt, Building2 } from 'lucide-react';

export interface NavItem { href: string; label: string; icon: LucideIcon; permission?: string; }

export const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Painel', icon: LayoutDashboard },
  { href: '/orders', label: 'Pedidos', icon: ShoppingCart, permission: 'orders.view' },
  { href: '/products', label: 'Produtos', icon: Package, permission: 'products.view' },
  { href: '/customers', label: 'Clientes', icon: Users, permission: 'customers.view' },
  { href: '/ingredients', label: 'Insumos', icon: Carrot, permission: 'products.view' },
  { href: '/recipes', label: 'Receitas', icon: ChefHat, permission: 'recipes.manage' },
  { href: '/combos', label: 'Combos', icon: Layers, permission: 'combos.manage' },
  { href: '/inventory', label: 'Estoque', icon: Boxes, permission: 'inventory.view' },
  { href: '/cash-register', label: 'Caixa', icon: Wallet, permission: 'cash.view' },
  { href: '/payments', label: 'Pagamentos', icon: CreditCard, permission: 'payments.view' },
  { href: '/financial', label: 'Financeiro', icon: BarChart3, permission: 'financial.view' },
  { href: '/reports', label: 'Relatórios', icon: Receipt, permission: 'reports.view' },
  { href: '/users', label: 'Usuários', icon: UserCog, permission: 'users.manage' },
  { href: '/settings', label: 'Configurações', icon: Settings, permission: 'settings.view' }
];
export { Building2, BookOpen };
