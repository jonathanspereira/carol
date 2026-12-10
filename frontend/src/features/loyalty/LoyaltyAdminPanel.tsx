'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
type Program={enabled:boolean;pointsPerCurrencyUnit:number;defaultRewardPoints:number;defaultRewardValue:string|number;pointsExpirationDays:number|null};
type Reward={id:string;title:string;description?:string|null;pointsCost:number;discountValue:string|number;active:boolean};
type Member={customer:{id:string;name:string;phone?:string|null};balance:number;lifetimeEarned:number;lifetimeRedeemed:number;active:boolean};
export function LoyaltyAdminPanel(){
 const qc=useQueryClient();
 const pq=useQuery({queryKey:['loyalty-admin-program'],queryFn:()=>api.get<Program>('/loyalty/admin/program')});
 const rq=useQuery({queryKey:['loyalty-admin-rewards'],queryFn:()=>api.get<Reward[]>('/loyalty/admin/rewards')});
 const mq=useQuery({queryKey:['loyalty-admin-members'],queryFn:()=>api.get<Member[]>('/loyalty/admin/customers')});
 const [program,setProgram]=useState<Program|null>(null),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[points,setPoints]=useState('100'),[value,setValue]=useState('5'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const current=program??pq.data;
 async function save(){if(!current)return;setBusy(true);try{await api.patch('/loyalty/admin/program',current);await qc.invalidateQueries({queryKey:['loyalty-admin-program']});setProgram(null);setNotice('Programa atualizado.')}catch(e){setNotice(e instanceof Error?e.message:'Falha ao salvar.')}finally{setBusy(false)}}
 async function add(){setBusy(true);try{await api.post('/loyalty/admin/rewards',{title,description,pointsCost:Number(points),discountValue:Number(value)});setTitle('');setDescription('');await qc.invalidateQueries({queryKey:['loyalty-admin-rewards']});setNotice('Recompensa cadastrada.')}catch(e){setNotice(e instanceof Error?e.message:'Falha ao cadastrar.')}finally{setBusy(false)}}
 async function toggle(r:Reward){try{await api.patch('/loyalty/admin/rewards/'+r.id,{active:!r.active});await qc.invalidateQueries({queryKey:['loyalty-admin-rewards']})}catch(e){setNotice(e instanceof Error?e.message:'Falha ao atualizar.')}}
 async function adjust(m:Member){const raw=window.prompt('Pontos a adicionar ou retirar (negativo):');if(raw===null)return;const amount=Number(raw);if(!Number.isInteger(amount)||!amount){setNotice('Informe um inteiro diferente de zero.');return}const reason=window.prompt('Justificativa:');if(!reason?.trim())return;try{await api.post('/loyalty/admin/customers/'+m.customer.id+'/adjustment',{points:amount,description:reason});await qc.invalidateQueries({queryKey:['loyalty-admin-members']});setNotice('Saldo ajustado.')}catch(e){setNotice(e instanceof Error?e.message:'Falha no ajuste.')}}
 return <div className="space-y-4">
 <Card title="Configurações do programa">{pq.isLoading?<LoadingState/>:pq.isError?<ErrorState/>:current&&<div className="grid gap-3 md:grid-cols-2">
 <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={current.enabled} onChange={e=>setProgram({...current,enabled:e.target.checked})}/> Programa ativo</label>
 <label className="text-sm">Pontos por R$ 1<input type="number" min="1" max="100" value={current.pointsPerCurrencyUnit} onChange={e=>setProgram({...current,pointsPerCurrencyUnit:Number(e.target.value)})} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>
 <label className="text-sm">Pontos da recompensa padrão<input type="number" min="1" value={current.defaultRewardPoints} onChange={e=>setProgram({...current,defaultRewardPoints:Number(e.target.value)})} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>
 <label className="text-sm">Valor padrão (R$)<input type="number" min="0.01" step="0.01" value={current.defaultRewardValue} onChange={e=>setProgram({...current,defaultRewardValue:Number(e.target.value)})} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>

 <button disabled={busy} onClick={save} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white md:col-span-2">Salvar configurações</button></div>}</Card>
 <Card title="Cadastrar recompensa"><div className="grid gap-3 md:grid-cols-2">
 <label className="text-sm">Nome<input value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>
 <label className="text-sm">Descrição<input value={description} onChange={e=>setDescription(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>
 <label className="text-sm">Pontos necessários<input type="number" min="1" value={points} onChange={e=>setPoints(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>
 <label className="text-sm">Desconto (R$)<input type="number" min="0.01" step="0.01" value={value} onChange={e=>setValue(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2"/></label>
 <button disabled={busy||!title.trim()} onClick={add} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white md:col-span-2">Cadastrar recompensa</button></div></Card>
 <Card title="Recompensas cadastradas">{rq.isLoading?<LoadingState/>:rq.isError?<ErrorState/>:!rq.data?.length?<EmptyState title="Nenhuma recompensa"/>:<DataTable rowKey={r=>r.id} data={rq.data} columns={[{key:'title',header:'Recompensa',render:r=><div><strong>{r.title}</strong><div className="text-xs text-ink-muted">{r.description}</div></div>},{key:'points',header:'Pontos',render:r=>r.pointsCost},{key:'value',header:'Desconto',render:r=>'R$ '+Number(r.discountValue).toFixed(2)},{key:'active',header:'Status',render:r=><button onClick={()=>toggle(r)} className="text-sm text-brand-700">{r.active?'Ativa · Desativar':'Inativa · Ativar'}</button>}]}/>}</Card>
 <Card title="Clientes participantes">{mq.isLoading?<LoadingState/>:mq.isError?<ErrorState/>:!mq.data?.length?<EmptyState title="Nenhum cliente cadastrado"/>:<DataTable rowKey={m=>m.customer.id} data={mq.data} columns={[{key:'customer',header:'Cliente',render:m=><div><strong>{m.customer.name}</strong><div className="text-xs text-ink-muted">{m.customer.phone}</div></div>},{key:'balance',header:'Saldo',render:m=><strong>{m.balance} pts</strong>},{key:'earned',header:'Acumulados',render:m=>m.lifetimeEarned},{key:'redeemed',header:'Resgatados',render:m=>m.lifetimeRedeemed},{key:'action',header:'Ação',render:m=><button onClick={()=>adjust(m)} className="text-sm text-brand-700">Ajustar pontos</button>}]}/>}</Card>
 {notice&&<p role="status" className="text-sm text-ink-muted">{notice}</p>}
 </div>
}