export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return <nav className="text-xs text-ink-muted" aria-label="Breadcrumb"><ol className="flex items-center gap-1">{items.map((it, i) => <li key={i} className="flex items-center gap-1">{i > 0 && <span>/</span>}{it.href ? <a href={it.href} className="hover:underline">{it.label}</a> : <span className="text-ink">{it.label}</span>}</li>)}</ol></nav>;
}
