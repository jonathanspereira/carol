import type { LucideIcon } from 'lucide-react';
import { Search, ChefHat, CheckCircle2, Truck, Flag } from 'lucide-react';

export type OrderStatus =
  | 'DRAFT' | 'PENDING' | 'CONFIRMED' | 'IN_PREPARATION' | 'READY'
  | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';

export type KanbanStage = 'EM_ANALISE' | 'EM_PREPARO' | 'PRONTO' | 'EM_ENTREGA' | 'FINALIZADOS' | 'CANCELADOS';

export interface KanbanColumn { id: KanbanStage; label: string; icon: LucideIcon; statuses: OrderStatus[]; dropStatus: OrderStatus; tone: string; }

export const KANBAN_COLUMNS: KanbanColumn[] = [
  { id: 'EM_ANALISE', label: 'Em análise', icon: Search, statuses: ['DRAFT', 'PENDING', 'CONFIRMED'], dropStatus: 'PENDING', tone: 'border-slate-300' },
  { id: 'EM_PREPARO', label: 'Em preparo', icon: ChefHat, statuses: ['IN_PREPARATION'], dropStatus: 'IN_PREPARATION', tone: 'border-amber-300' },
  { id: 'PRONTO', label: 'Pronto', icon: CheckCircle2, statuses: ['READY'], dropStatus: 'READY', tone: 'border-green-300' },
  { id: 'EM_ENTREGA', label: 'Em entrega', icon: Truck, statuses: ['OUT_FOR_DELIVERY'], dropStatus: 'OUT_FOR_DELIVERY', tone: 'border-blue-300' },
  { id: 'FINALIZADOS', label: 'Finalizados', icon: Flag, statuses: ['DELIVERED', 'COMPLETED'], dropStatus: 'COMPLETED', tone: 'border-gray-300' },
  { id: 'CANCELADOS', label: 'Cancelados', icon: Flag, statuses: ['CANCELLED'], dropStatus: 'CANCELLED', tone: 'border-red-300' },
];

export function stageForStatus(status: OrderStatus): KanbanStage {
  const col = KANBAN_COLUMNS.find((c) => c.statuses.includes(status));
  return col?.id ?? 'EM_ANALISE';
}

export const STAGE_ORDER: KanbanStage[] = ['EM_ANALISE', 'EM_PREPARO', 'PRONTO', 'EM_ENTREGA', 'FINALIZADOS'];
export function nextStage(stage: KanbanStage): KanbanStage | null { const i = STAGE_ORDER.indexOf(stage); return i >= 0 && i < STAGE_ORDER.length - 1 ? STAGE_ORDER[i + 1] : null; }
export function dropStatusFor(stage: KanbanStage): OrderStatus | null { if (stage === 'CANCELADOS') return null; return KANBAN_COLUMNS.find((c) => c.id === stage)?.dropStatus ?? null; }
