'use client';
import { formatNumber } from '@/lib/format';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';

interface Ingredient{id:string;name:string;baseUnit:string;averageCost:string;inventory?:{currentQuantity:string};}
export function InsumosTab(){const{data,isLoading,isError}=useQuery({queryKey:['ingredients'],queryFn:()=>api.get<Ingredient[]>('/ingredients')});const rows=data??[];if(isLoading)return <LoadingState/>;if(isError)return <ErrorState/>;if(!rows.length)return <EmptyState title="Nenhum insumo"/>;return <DataTable rowKey={(i)=>i.id} data={rows} columns={[{key:'name',header:'Insumo'},{key:'baseUnit',header:'Unidade'},{key:'averageCost',header:'Custo médio',render:(i)=>formatNumber(i.averageCost,4)},{key:'stock',header:'Estoque',render:(i)=>`${formatNumber(i.inventory?.currentQuantity??0)} ${i.baseUnit}`}]}/>;}
