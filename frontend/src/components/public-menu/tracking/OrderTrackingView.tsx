'use client';

import Link from 'next/link';
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  ChefHat,
  PackageCheck,
  Truck,
  XCircle,
  MessageCircle,
  ArrowLeft,
  RefreshCw,
  Copy,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { publicMenuApi } from '@/services/public-menu';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const ACTIVE_STATUSES = new Set(['DRAFT', 'PENDING', 'CONFIRMED', 'IN_PREPARATION', 'READY', 'OUT_FOR_DELIVERY']);
const PAYMENT_METHOD_LABEL: Record<string, string> = {
  PIX: 'PIX',
  CASH: 'Dinheiro',
  DEBIT_CARD: 'Cartão de Débito',
  CREDIT_CARD: 'Cartão de Crédito',
};

function buildSteps(orderType: 'DELIVERY' | 'PICKUP') {
  return [
    { key: 'RECEIVED', label: 'Recebido', statuses: ['DRAFT', 'PENDING'], icon: Clock },
    { key: 'CONFIRMED', label: 'Confirmado', statuses: ['CONFIRMED'], icon: CheckCircle2 },
    { key: 'PREP', label: 'Em preparo', statuses: ['IN_PREPARATION'], icon: ChefHat },
    { key: 'READY', label: orderType === 'DELIVERY' ? 'Pronto p/ envio' : 'Pronto p/ retirada', statuses: ['READY'], icon: PackageCheck },
    ...(orderType === 'DELIVERY'
      ? [{ key: 'DELIVERY', label: 'Saiu para entrega', statuses: ['OUT_FOR_DELIVERY'], icon: Truck }]
      : []),
    { key: 'DONE', label: 'Concluído', statuses: ['DELIVERED', 'COMPLETED'], icon: CheckCircle2 },
  ];
}

export function OrderTrackingView({
  trackingToken,
  fallbackSlug,
}: {
  trackingToken: string;
  fallbackSlug?: string;
}) {
  const [copiedPix, setCopiedPix] = useState(false);
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['public-order-tracking', trackingToken],
    queryFn: () => publicMenuApi.getOrderTracking(trackingToken),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && ACTIVE_STATUSES.has(status) ? 15000 : false;
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <LoadingState label="Carregando detalhes do pedido..." />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ErrorState
          message="Não foi possível encontrar este pedido."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const isCancelled = data.status === 'CANCELLED';
  const steps = buildSteps(data.orderType);
  const activeStepIdx = Math.max(
    0,
    steps.findIndex((s) => s.statuses.includes(data.status)),
  );
  const menuSlug = data.company.slug ?? fallbackSlug;
  const whatsappDigits = data.company.whatsappNumber?.replace(/\D/g, '') ?? '';

  return (
    <main className="min-h-screen bg-surface-subtle px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        {menuSlug && (
          <Link
            href={`/cardapio/${menuSlug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para {data.company.name}
          </Link>
        )}

        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                {data.company.name}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-ink">
                Pedido #{data.orderNumber}
              </h1>
              <p className="mt-1 text-xs text-ink-muted">
                Olá, {data.customerFirstName}! Realizado em {formatDateTime(data.createdAt)}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <Badge tone={isCancelled ? 'danger' : 'brand'}>{data.statusLabel}</Badge>
              <button
                type="button"
                onClick={() => refetch()}
                className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
                Atualizar
              </button>
            </div>
          </div>

          {isCancelled ? (
            <div className="mt-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <div>
                <p className="font-semibold">Pedido cancelado</p>
                {data.cancellationReason && (
                  <p className="mt-1 text-xs">Motivo: {data.cancellationReason}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <div className="grid gap-3 sm:grid-cols-3">
                {steps.map((step, idx) => {
                  const Icon = step.icon;
                  const done = idx <= activeStepIdx;
                  const current = idx === activeStepIdx;
                  return (
                    <div
                      key={step.key}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg border p-2.5 text-xs transition',
                        current
                          ? 'border-brand-600 bg-brand-50 font-semibold text-brand-900'
                          : done
                            ? 'border-brand-200 bg-white text-brand-700'
                            : 'border-line bg-surface-subtle text-ink-subtle',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{step.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-ink-muted">
                <span>
                  Modalidade:{' '}
                  <strong className="text-ink">
                    {data.orderType === 'DELIVERY' ? 'Entrega' : 'Retirada no local'}
                  </strong>
                </span>
                <span>
                  Preparo estimado: <strong className="text-ink">{data.estimatedPrepMinutes} min</strong>
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card title="Itens do pedido">
          <ul className="divide-y divide-line text-sm">
            {data.items.map((it, idx) => (
              <li key={idx} className="py-2.5 flex justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">
                    {it.quantity}× {it.name}
                  </p>
                  {it.notes && <p className="text-xs italic text-ink-muted">Obs: {it.notes}</p>}
                </div>
                <span className="shrink-0 font-semibold text-ink">{formatCurrency(it.total)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span>{formatCurrency(Number(data.subtotal) + Number(data.additionsTotal))}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>Taxa de entrega</span>
              <span>{Number(data.deliveryFee) === 0 ? 'Grátis' : formatCurrency(data.deliveryFee)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
              <span>Total</span>
              <span>{formatCurrency(data.total)}</span>
            </div>
          </div>
        </Card>

        <Card title="Pagamento">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <p className="font-medium text-ink">
                {data.paymentMethod ? PAYMENT_METHOD_LABEL[data.paymentMethod] ?? data.paymentMethod : 'A definir'}
              </p>
              {data.changeFor && (
                <p className="text-xs text-ink-muted">
                  Troco solicitado para {formatCurrency(data.changeFor)}
                </p>
              )}
            </div>
            <Badge tone={data.paymentStatus === 'PAID' ? 'success' : 'warning'}>
              {data.paymentStatusLabel}
            </Badge>
          </div>
          {data.paymentMethod === 'PIX' && data.paymentStatus !== 'PAID' && !isCancelled && (
            <div className="mt-4 border-t border-line pt-4">
              {data.pixCopyPaste ? (
                <div className="space-y-3 text-center">
                  <p className="text-sm font-semibold text-ink">Pague com Pix</p>
                  <p className="text-xs text-ink-muted">Escaneie o QR Code no aplicativo do seu banco ou copie o código Pix abaixo.</p>
                  <div className="mx-auto flex w-fit rounded-xl border border-line bg-white p-3">
                    <QRCodeSVG value={data.pixCopyPaste} size={220} level="M" marginSize={4} />
                  </div>
                  <p className="text-lg font-bold text-ink">{formatCurrency(data.total)}</p>
                  <Button type="button" variant="outline" className="w-full" icon={<Copy className="h-4 w-4" />} onClick={async () => {
                    try { await navigator.clipboard.writeText(data.pixCopyPaste!); setCopiedPix(true); } catch { setCopiedPix(false); }
                  }}>
                    {copiedPix ? 'Código Pix copiado' : 'Copiar código Pix'}
                  </Button>
                </div>
              ) : (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">A loja ainda não configurou os dados Pix para gerar o QR Code. Entre em contato pelo WhatsApp para receber os dados de pagamento.</p>
              )}
            </div>
          )}
        </Card>

        {whatsappDigits && (
          <a
            href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
              `Olá! Gostaria de falar sobre o pedido #${data.orderNumber}.`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button type="button" variant="primary" className="w-full" icon={<MessageCircle className="h-4 w-4" />}>
              Falar com a loja no WhatsApp
            </Button>
          </a>
        )}
      </div>
    </main>
  );
}
