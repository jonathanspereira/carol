'use client';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { forgotPasswordSchema } from '@/features/auth/schemas';

export default function ForgotPasswordPage() {
  const { success, error } = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(forgotPasswordSchema) });
  const onSubmit = async (v: { email: string }) => { try { await api.post('/auth/forgot-password', v); success('Se o e-mail existir, enviaremos instruções.'); } catch { error('Não foi possível processar. Tente novamente.'); } };
  return <div className="flex min-h-screen items-center justify-center bg-surface-subtle p-4"><Card className="w-full max-w-sm">
    <h1 className="mb-1 text-lg font-semibold">Recuperar senha</h1><p className="mb-5 text-xs text-ink-muted">Informe seu e-mail para receber instruções.</p>
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4"><Input label="E-mail" type="email" {...register('email')} error={errors.email?.message} /><Button type="submit" className="w-full" loading={isSubmitting}>Enviar</Button></form>
    <p className="mt-4 text-center text-sm"><Link href="/login" className="text-brand-600 hover:underline">Voltar ao login</Link></p>
  </Card></div>;
}
