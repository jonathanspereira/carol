import type { LucideIcon } from 'lucide-react';
import { ShoppingCart, Package, Users, BookOpen, Settings, Receipt } from 'lucide-react';

export interface NavItem { href: string; label: string; icon: LucideIcon; permission?: string; }

/** CAROL sidebar. Removed Painel/Receitas/Estoque/Pagamentos/Financeiro/Usuários (internal logic preserved). */
export const NAV_ITEMS: NavItem[] = [
  { href: '/orders', label: 'Gestor de Pedidos', icon: ShoppingCart, permission: 'orders.view' },
  { href: '/menu-settings', label: 'Editor de Cardápio', icon: BookOpen, permission: 'settings.view' },
  { href: '/products', label: 'Produtos', icon: Package, permission: 'products.view' },
  { href: '/customers', label: 'Clientes', icon: Users, permission: 'customers.view' },
  { href: '/reports', label: 'Relatórios', icon: Receipt, permission: 'reports.view' },
  { href: '/settings', label: 'Configurações', icon: Settings, permission: 'settings.view' },
];
