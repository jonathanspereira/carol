'use client';
import Link from 'next/link';
import { Plus, Package } from 'lucide-react';
import { Button } from '@/components/ui/Button';

// Per-page primary action button (each page shows a DIFFERENT, WORKING button).
export function NewOrderAction() { return <Link href="/orders?new=1"><Button size="sm" icon={<Plus className="h-4 w-4"/>}>Novo pedido</Button></Link>; }
export function NewProductAction() { return <Link href="/products/new"><Button size="sm" icon={<Package className="h-4 w-4"/>}>Novo produto</Button></Link>; }
