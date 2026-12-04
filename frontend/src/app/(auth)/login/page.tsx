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
import { loginSchema, type LoginValues } from '@/features/auth/schemas';
import { APP_NAME, APP_TAGLINE } from '@/config';

export default function LoginPage() {
  const { login } = useAuth(); const router = useRouter(); const { error } = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const onSubmit = async (v: LoginValues) => { try { await login(v.email, v.password); router.push('/dashboard'); } catch (e) { error(e instanceof Error ? e.message : 'Falha no login'); } };
  return <div className="flex min-h-screen items-center justify-center bg-surface-subtle p-4">
    <Card className="w-full max-w-sm">
      <div className="mb-6 text-center"><span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">C</span><h1 className="text-lg font-semibold">{APP_NAME}</h1><p className="text-xs text-ink-muted">{APP_TAGLINE}</p></div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input label="E-mail" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
        <Input label="Senha" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
        <div className="text-right"><Link href="/forgot-password" className="text-xs text-brand-600 hover:underline">Esqueci minha senha</Link></div>
        <Button type="submit" className="w-full" loading={isSubmitting}>Entrar</Button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-muted">Não tem conta? <Link href="/register" className="text-brand-600 hover:underline">Cadastre sua empresa</Link></p>
    </Card>
  </div>;
}
