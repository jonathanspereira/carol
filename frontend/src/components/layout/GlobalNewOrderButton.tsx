'use client'; import Link from 'next/link'; import { Plus } from 'lucide-react'; import { Button } from '@/components/ui/Button'; import { useAuth } from '@/features/auth/AuthProvider';
export function GlobalNewOrderButton(){const{hasPermission}=useAuth();if(!hasPermission('orders.create'))return null;return <Link href="/orders?new=1"><Button size="sm" >+ NOVO PEDIDO</Button></Link>;}
