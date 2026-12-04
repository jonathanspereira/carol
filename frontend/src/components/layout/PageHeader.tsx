import { Breadcrumbs } from './Breadcrumbs';
export function PageHeader({ title, description, action, breadcrumbs }: { title: string; description?: string; action?: React.ReactNode; breadcrumbs?: { label: string; href?: string }[] }) {
  return <div className="mb-5">
    {breadcrumbs && <div className="mb-1"><Breadcrumbs items={breadcrumbs} /></div>}
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold text-ink">{title}</h1>{description && <p className="text-sm text-ink-muted">{description}</p>}</div>{action}</div>
  </div>;
}
