'use client';
import { Popover } from './Popover';
export interface DropdownItem { label: string; onClick: () => void; danger?: boolean; }
export function Dropdown({ trigger, items }: { trigger: React.ReactNode; items: DropdownItem[] }) {
  return <Popover trigger={trigger}><ul className="min-w-[160px] text-sm">{items.map((it, i) => <li key={i}><button onClick={it.onClick} className={'block w-full rounded px-3 py-2 text-left hover:bg-surface-muted ' + (it.danger ? 'text-danger' : 'text-ink')}>{it.label}</button></li>)}</ul></Popover>;
}
