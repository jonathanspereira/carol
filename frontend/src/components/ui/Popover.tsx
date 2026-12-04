'use client';
import { useState } from 'react';
export function Popover({ trigger, children }: { trigger: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="relative inline-block"><div onClick={() => setOpen((o) => !o)}>{trigger}</div>
    {open && <><div className="fixed inset-0 z-10" onClick={() => setOpen(false)} /><div className="absolute right-0 z-20 mt-2 rounded-lg border border-line bg-white p-3 shadow-pop">{children}</div></>}</div>;
}
