'use client';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/format';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';

interface Combo{id:string;name:string;comboPrice?:string;active:boolean;items?:unknown[];}
export function CombosTab(){const{data,isLoading,isError}=useQuery({queryKey:['combos'],queryFn:()=>api.get<Combo[]|{data:Combo[]}>('/combos').then((r)=>Array.isArray(r)?r:r.data)});const rows=data??[];if(isLoading)return <LoadingState/>;if(isError)return <ErrorState/>;if(!rows.length)return <EmptyState title="Nenhum combo"/>;return <DataTable rowKey={(c)=>c.id} data={rows} columns={[{key:'name',header:'Combo'},{key:'comboPrice',header:'Preço',render:(c)=>c.comboPrice?formatCurrency(c.comboPrice):'—'},{key:'items',header:'Itens',render:(c)=>c.items?.length??0},{key:'active',header:'Status',render:(c)=>c.active?<Badge tone="success">Ativo</Badge>:<Badge tone="neutral">Inativo</Badge>}]}/>;}
