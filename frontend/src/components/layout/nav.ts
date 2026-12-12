import type { LucideIcon } from 'lucide-react';
import { ShoppingCart, BookOpen, Receipt, Store, Package } from 'lucide-react';

export interface NavChild { href: string; label: string; permission?: string; }
export interface NavItem { href: string; label: string; icon: LucideIcon; permission?: string; children?: NavChild[]; }

export const NAV_ITEMS: NavItem[] = [
 { href: '/financeiro', label: 'Financeiro', icon: Wallet, permission: 'financial.view' },
  { href: '/orders', label: 'Gestor de Pedidos', icon: ShoppingCart, permission: 'orders.view' },
  { href: '/menu-settings', label: 'Editor de Cardápio', icon: BookOpen, permission: 'settings.view', children: [
    { href: '/menu-settings', label: 'Configurações do editor', permission: 'settings.view' },
  ] },
  { href: '/products', label: 'Produtos', icon: Package, permission: 'products.view', children: [
    { href: '/products?tab=produto', label: 'Cadastro de produtos', permission: 'products.view' },
    { href: '/products?tab=categorias', label: 'Categorias', permission: 'products.view' },
    { href: '/products?tab=combos', label: 'Combos', permission: 'combos.manage' },
    { href: '/products?tab=insumos', label: 'Insumos', permission: 'products.view' },
  ] },
  { href: '/reports', label: 'Relatórios', icon: Receipt, permission: 'reports.view', children: [
    { href: '/reports', label: 'Visão geral', permission: 'reports.view' },
  ] },
  { href: '/admin-loja', label: 'Administrar Loja', icon: Store, permission: 'settings.view', children: [
    { href: '/admin-loja?tab=dados', label: 'Dados da loja', permission: 'settings.view' },
    { href: '/admin-loja?tab=horarios', label: 'Horários', permission: 'settings.view' },
    { href: '/admin-loja?tab=entrega', label: 'Entrega', permission: 'settings.view' },
    { href: '/admin-loja?tab=pagamento', label: 'Pagamento', permission: 'settings.view' },
    { href: '/admin-loja?tab=custos', label: 'Custos fixos', permission: 'settings.view' },
    { href: '/admin-loja?tab=usuarios', label: 'Usuários', permission: 'settings.view' },
    { href: '/admin-loja?tab=financeiro', label: 'Financeiro', permission: 'financial.view' },
    { href: '/admin-loja?tab=resumo-financeiro', label: 'Resumo financeiro', permission: 'financial.view' },
  ] },
];