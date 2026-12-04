'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { registerCompanySchema, type RegisterCompanyValues } from '@/features/auth/schemas';
import { APP_NAME } from '@/config';

export default function RegisterPage() {
  const { registerCompany } = useAuth(); const router = useRouter(); const { error, success } = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterCompanyValues>({ resolver: zodResolver(registerCompanySchema) });
  const onSubmit = async (v: RegisterCompanyValues) => { try { await registerCompany(v); success('Empresa cadastrada!'); router.push('/dashboard'); } catch (e) { error(e instanceof Error ? e.message : 'Falha no cadastro'); } };
  return <div className="flex min-h-screen items-center justify-center bg-surface-subtle p-4">
    <Card className="w-full max-w-md">
      <h1 className="mb-1 text-lg font-semibold">Cadastre sua empresa na {APP_NAME}</h1><p className="mb-5 text-xs text-ink-muted">Comece grátis. Gerencie tudo em um só lugar.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <Input label="Nome da empresa" {...register('businessName')} error={errors.businessName?.message} />
        <Input label="CNPJ" placeholder="00.000.000/0001-00" {...register('cnpj')} error={errors.cnpj?.message} />
        <Input label="Nome do responsável" {...register('ownerName')} error={errors.ownerName?.message} />
        <Input label="E-mail" type="email" {...register('email')} error={errors.email?.message} />
        <Input label="Senha" type="password" {...register('password')} error={errors.password?.message} />
        <Input label="Confirmação de senha" type="password" {...register('passwordConfirmation')} error={errors.passwordConfirmation?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Criar conta</Button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-muted">Já tem conta? <Link href="/login" className="text-brand-600 hover:underline">Entrar</Link></p>
    </Card>
  </div>;
}
