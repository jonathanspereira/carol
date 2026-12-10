import type { LucideIcon } from 'lucide-react';
import { ShoppingCart, BookOpen, Receipt, Store, Package } from 'lucide-react';

export interface NavChild { href: string; label: string; permission?: string; }
export interface NavItem { href: string; label: string; icon: LucideIcon; permission?: string; children?: NavChild[]; }

/** CAROL sidebar. Child links reuse existing feature routes. */
export const NAV_ITEMS: NavItem[] = [
  { href: '/orders', label: 'Gestor de Pedidos', icon: ShoppingCart, permission: 'orders.view', children: [
    { href: '/orders', label: 'Pedidos', permission: 'orders.view' },
    { href: '/orders/new', label: 'Novo pedido', permission: 'orders.create' },
  ] },
  { href: '/menu-settings', label: 'Editor de Cardápio', icon: BookOpen, permission: 'settings.view', children: [
    { href: '/menu-settings', label: 'Configurações do editor', permission: 'settings.view' },
  ] },
  { href: '/products', label: 'Produtos', icon: Package, permission: 'products.view', children: [
    { href: '/products', label: 'Cadastro de produtos', permission: 'products.view' },
    { href: '/combos', label: 'Combos', permission: 'combos.manage' },
    { href: '/pricing', label: 'Precificação e ficha técnica', permission: 'pricing.view' },
    { href: '/ingredients', label: 'Insumos', permission: 'products.view' },
  ] },
  { href: '/reports', label: 'Relatórios', icon: Receipt, permission: 'reports.view', children: [
    { href: '/reports', label: 'Visão geral', permission: 'reports.view' },
  ] },
  { href: '/admin-loja', label: 'Administrar Loja', icon: Store, permission: 'settings.view', children: [
    { href: '/admin-loja', label: 'Dados da loja', permission: 'settings.view' },
    { href: '/admin-loja', label: 'Horários', permission: 'settings.view' },
    { href: '/admin-loja', label: 'Entrega e pagamento', permission: 'settings.view' },
    { href: '/admin-loja', label: 'Custos fixos e usuários', permission: 'settings.view' },
  ] },
];
