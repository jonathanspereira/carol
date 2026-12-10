'use client';

import { useState } from 'react';
import { Clock, MapPin, Phone, MessageCircle, Store, Truck, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/format';
import { CustomerAccountPanel } from '../CustomerAccountPanel';
import type { PublicCompanyInfo, StoreOperatingStatus } from '@/types/public-menu';

interface MenuHeaderProps {
  company: PublicCompanyInfo;
  operatingStatus: StoreOperatingStatus;
  slug: string;
}

export function MenuHeader({ company, operatingStatus, slug }: MenuHeaderProps) {
  const [showHours, setShowHours] = useState(false);

  const minOrder = Number(company.minimumOrderAmount) || 0;
  const deliveryFee = Number(company.deliveryFee) || 0;
  const freeThreshold = company.freeDeliveryThreshold ? Number(company.freeDeliveryThreshold) : null;
  const whatsappDigits = company.whatsappNumber?.replace(/\D/g, '') ?? '';

  return (
    <header className="border-b border-line bg-white">
      {/* Cover / Banner */}
      <div className="relative h-36 w-full overflow-hidden bg-gradient-to-r from-brand-700 via-brand-600 to-brand-500 sm:h-48">
        {company.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={company.bannerUrl}
            alt={`Capa de ${company.name}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-end px-8 opacity-15">
            <Store className="h-32 w-32 text-white" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />
      </div>

      <div className="mx-auto max-w-5xl px-4 pb-5">
        <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-end gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-4 border-white bg-white shadow-card sm:h-24 sm:w-24">
              {company.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={company.logoUrl}
                  alt={company.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-brand-700">
                  {company.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0 pt-2 sm:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-ink sm:text-2xl">{company.name}</h1>
                {operatingStatus.acceptingOrders ? (
                  <Badge tone="success">Aberto agora</Badge>
                ) : (
                  <Badge tone="danger">{operatingStatus.isOpen ? 'Pedidos pausados' : 'Fechado'}</Badge>
                )}
              </div>
              {company.description && (
                <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{company.description}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomerAccountPanel slug={slug} />
            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-xs font-medium text-white shadow-card transition hover:bg-brand-700"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            )}
            {company.contactPhone && (
              <a
                href={`tel:${company.contactPhone.replace(/[^\d+]/g, '')}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-ink transition hover:bg-surface-muted"
              >
                <Phone className="h-3.5 w-3.5 text-brand-600" />
                {company.contactPhone}
              </a>
            )}
          </div>
        </div>

        {/* Operating warning banner when closed or paused */}
        {!operatingStatus.acceptingOrders && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Pedidos online indisponíveis:</strong>{' '}
                {operatingStatus.reason ?? 'Estabelecimento fechado no momento.'}
              </span>
            </div>
            {operatingStatus.nextOpeningLabel && (
              <span className="text-xs font-semibold text-amber-800">
                {operatingStatus.nextOpeningLabel}
              </span>
            )}
          </div>
        )}

        {/* Metadata pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1">
            <Clock className="h-3.5 w-3.5 text-brand-600" />
            Preparo estimado: <strong className="text-ink">{company.estimatedPrepMinutes} min</strong>
          </span>

          {company.deliveryEnabled && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1">
              <Truck className="h-3.5 w-3.5 text-brand-600" />
              Entrega:{' '}
              <strong className="text-ink">
                {deliveryFee === 0 ? 'Grátis' : formatCurrency(deliveryFee)}
              </strong>
              {freeThreshold !== null && deliveryFee > 0 && (
                <span className="text-brand-700">
                  (grátis acima de {formatCurrency(freeThreshold)})
                </span>
              )}
            </span>
          )}

          {company.pickupEnabled && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1">
              <Store className="h-3.5 w-3.5 text-brand-600" />
              Retirada disponível
            </span>
          )}

          {minOrder > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1">
              Pedido mínimo: <strong className="text-ink">{formatCurrency(minOrder)}</strong>
            </span>
          )}

          {company.address && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1">
              <MapPin className="h-3.5 w-3.5 text-brand-600" />
              {company.address}
            </span>
          )}

          {operatingStatus.schedule.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHours((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 font-medium text-ink transition hover:bg-surface-muted"
            >
              Horários
              {showHours ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {showHours && operatingStatus.schedule.length > 0 && (
          <div className="mt-3 grid gap-2 rounded-lg border border-line bg-surface-subtle p-3 text-xs sm:grid-cols-2 md:grid-cols-4">
            {operatingStatus.schedule.map((s) => (
              <div key={s.dayIndex} className="flex items-center justify-between rounded bg-white px-2.5 py-1.5 border border-line">
                <span className="font-medium text-ink">{s.dayLabel}</span>
                <span className={s.enabled ? 'text-ink-muted' : 'text-danger'}>
                  {s.enabled ? `${s.open} – ${s.close}` : 'Fechado'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
