import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { existsSync } from 'node:fs';

vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ success: () => undefined, error: () => undefined, toast: () => undefined }) }));
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ hasPermission: () => true, hasRole: () => true, user: { roles: ['OWNER'] } }) }));

import { AdminStore, ADMIN_TABS } from './AdminStore';

describe('Administrar Loja', () => {
  it('route page exists connecting existing AdminStore', () => { expect(existsSync(new URL('../../app/(dashboard)/admin-loja/page.tsx', import.meta.url)) || existsSync('frontend/src/app/(dashboard)/admin-loja/page.tsx') || existsSync('src/app/(dashboard)/admin-loja/page.tsx')).toBe(true); });

  it('includes financial management and daily summary tabs', () => { expect(ADMIN_TABS.map((t) => t.label)).toEqual(['Dados da Loja', 'Horários', 'Entrega', 'Pagamento', 'Custos Fixos', 'Precificação', 'Usuários', 'Financeiro', 'Resumo financeiro', 'Pedidos retroativos']); });

  it('renders page title + initial tab content', () => { const qc = new QueryClient(); const html = renderToStaticMarkup(<QueryClientProvider client={qc}><AdminStore /></QueryClientProvider>); expect(html).toContain('Administrar Loja'); expect(html).toContain('Dados da Loja'); expect(html).not.toContain('cardápio online'); });
});
