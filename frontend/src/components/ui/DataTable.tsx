'use client';
export interface Column<T> { key: string; header: string; render?: (row: T) => React.ReactNode; className?: string; }
export interface DataTableProps<T> { columns: Column<T>[]; data: T[]; rowKey: (row: T) => string; onRowClick?: (row: T) => void; }
export function DataTable<T>({ columns, data, rowKey, onRowClick }: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-white">
      <table className="w-full text-sm">
        <thead className="bg-surface-subtle text-left text-xs uppercase tracking-wide text-ink-muted">
          <tr>{columns.map((c) => <th key={c.key} className={'px-4 py-3 font-medium ' + (c.className ?? '')}>{c.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((row) => (
            <tr key={rowKey(row)} onClick={() => onRowClick?.(row)} className={'hover:bg-surface-subtle ' + (onRowClick ? 'cursor-pointer' : '')}>
              {columns.map((c) => <td key={c.key} className={'px-4 py-3 ' + (c.className ?? '')}>{c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
