'use client';

import { SearchInput } from '@/components/ui/SearchInput';
import { cn } from '@/lib/cn';
import type { PublicCategory } from '@/types/public-menu';

interface CategoryNavProps {
  categories: PublicCategory[];
  hasCombos: boolean;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
}

export function CategoryNav({
  categories,
  hasCombos,
  selectedCategoryId,
  onSelectCategory,
  search,
  onSearchChange,
}: CategoryNavProps) {
  return (
    <div className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Categorias do cardápio" className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => onSelectCategory('ALL')}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition focus-ring',
              selectedCategoryId === 'ALL'
                ? 'bg-brand-600 text-white shadow-card'
                : 'bg-surface-muted text-ink-muted hover:text-ink',
            )}
          >
            Todos
          </button>

          {hasCombos && (
            <button
              type="button"
              onClick={() => onSelectCategory('COMBOS')}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition focus-ring',
                selectedCategoryId === 'COMBOS'
                  ? 'bg-brand-600 text-white shadow-card'
                  : 'bg-surface-muted text-ink-muted hover:text-ink',
              )}
            >
              Combos
            </button>
          )}

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition focus-ring',
                selectedCategoryId === cat.id
                  ? 'bg-brand-600 text-white shadow-card'
                  : 'bg-surface-muted text-ink-muted hover:text-ink',
              )}
            >
              {cat.name}
            </button>
          ))}
        </nav>

        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder="Buscar produto ou categoria..."
          className="w-full sm:w-64"
        />
      </div>
    </div>
  );
}
