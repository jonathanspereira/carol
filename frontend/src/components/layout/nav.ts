import type { LucideIcon } from 'lucide-react';
import { ShoppingCart, BookOpen, Receipt, Store } from 'lucide-react';

export interface NavItem { href: string; label: string; icon: LucideIcon; permission?: string; }

/** CAROL sidebar. Removed Painel/Receitas/Estoque/Pagamentos/Financeiro/Usuários (internal logic preserved). */
export const NAV_ITEMS: NavItem[] = [
  { href: '/orders', label: 'Gestor de Pedidos', icon: ShoppingCart, permission: 'orders.view' },
  { href: '/menu-settings', label: 'Editor de Cardápio', icon: BookOpen, permission: 'settings.view' },
  { href: '/reports', label: 'Relatórios', icon: Receipt, permission: 'reports.view' },
  { href: '/admin-loja', label: 'Administrar Loja', icon: Store, permission: 'settings.view' },
];
