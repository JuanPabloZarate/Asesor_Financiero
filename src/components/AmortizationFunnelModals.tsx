'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import QrPaymentCard from '@/components/QrPaymentCard';
import {
  AMORTIZATION_BANKS,
  AMORTIZATION_CREDIT_TYPES,
  CASE_ADVISORY_OFFER,
  FREE_CLASS_OFFER,
  SPECIALIZED_CLASS_OFFER,
  buildAmortizationWhatsAppUrl,
  formatAmortizationSummary,
  type AmortizationSummaryContext,
} from '@/data/amortizationFunnel';
import type { CreditType, QROrder } from '@/types';

export interface FunnelPrefillData {
  customerName?: string;
  customerPhone?: string;
  creditType?: CreditType;
  bankName?: string;
}

export interface FreeClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  calculatorSummary?: AmortizationSummaryContext | string | null;
  onOpenSpecializedClass?: (prefill?: FunnelPrefillData) => void;
}

export interface SpecializedClassQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  calculatorSummary?: AmortizationSummaryContext | string | null;
  prefill?: FunnelPrefillData | null;
}

export interface CaseAdvisoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  calculatorSummary?: AmortizationSummaryContext | string | null;
  prefill?: FunnelPrefillData | null;
}

function getOrCreateAnonymousId(): { anonId: string; sessionId?: string } {
  if (typeof window === 'undefined') {
    return { anonId: `anon_${Date.now()}` };
  }
  const existingAnon =
    window.localStorage.getItem('cuotaclara_anon_id') ||
    window.localStorage.getItem('ca_anon_id');
  const anonId =
    existingAnon ||
    `anon_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
  window.localStorage.setItem('cuotaclara_anon_id', anonId);
  const sessionId = window.localStorage.getItem('cuotaclara_session_id') || undefined;
  return { anonId, sessionId };
}

function getCreditTypeLabel(creditType: CreditType): string {
  return (
    AMORTIZATION_CREDIT_TYPES.find((item) => item.id === creditType)?.label ??
    creditType
  );
}

/* -------------------------------------------------------------------------- */
/* 1. FreeClassModal                                                          */
/* -------------------------------------------------------------------------- */

export function FreeClassModal({
  isOpen,
  onClose,
  calculatorSummary,
  onOpenSpecializedClass,
}: FreeClassModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [creditType, setCreditType] = useState<CreditType>('vivienda');
  const [bankName, setBankName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [requestCode, setRequestCode] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedSummary = formatAmortizationSummary(calculatorSummary);
  const creditLabel = getCreditTypeLabel(creditType);

  const whatsappAccessUrl = buildAmortizationWhatsAppUrl(
    `Hola Asesor Bancario, me inscribí a la "${FREE_CLASS_OFFER.title}"${
      requestCode ? ` (Código: ${requestCode})` : ''
    }. Nombre: ${customerName.trim()} | Crédito: ${creditLabel}${
      bankName ? ` | Banco: ${bankName}` : ''
    }${formattedSummary ? ` | Simulación: ${formattedSummary}` : ''}. Quiero el enlace de acceso de hoy.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError('Ingresa tu Nombre y WhatsApp para enviarte el acceso a la clase de hoy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { anonId, sessionId } = getOrCreateAnonymousId();
      const summaryText = [
        `Inscripción a ${FREE_CLASS_OFFER.title}`,
        `Crédito: ${creditLabel}`,
        bankName ? `Banco: ${bankName}` : '',
        formattedSummary ? `Simulación: ${formattedSummary}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'service_request',
          serviceSlug: FREE_CLASS_OFFER.slug,
          serviceInterest: FREE_CLASS_OFFER.title,
          sessionId,
          anonymousId: anonId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          bankName: bankName || undefined,
          summary: summaryText,
          quickAnalysis: formattedSummary || undefined,
          whatsappUrl: whatsappAccessUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setFormError(data?.error || 'No pudimos registrar tu inscripción. Intenta nuevamente.');
        return;
      }

      setRequestCode(data.request?.request_code ?? 'REGISTRADO');
    } catch {
      setFormError('Error de conexión al registrar tu cupo. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="free-class-modal-title"
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <CalendarClock className="h-3.5 w-3.5" />
              {FREE_CLASS_OFFER.badge}
            </span>
            <h2
              id="free-class-modal-title"
              className="mt-1.5 text-base font-extrabold leading-snug sm:text-lg"
            >
              {FREE_CLASS_OFFER.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
            aria-label="Cerrar modal de clase gratuita"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!requestCode ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                {FREE_CLASS_OFFER.subtitle}
              </p>

              {formattedSummary && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                  <span className="font-bold">Tu simulación adjunta:</span>{' '}
                  {formattedSummary}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="free-class-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Nombre completo <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="free-class-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej. Carlos Mendoza"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="free-class-phone"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="free-class-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej. 76543210"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Tipo de crédito
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AMORTIZATION_CREDIT_TYPES.map((ct) => {
                    const active = creditType === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setCreditType(ct.id)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {ct.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Banco (opcional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AMORTIZATION_BANKS.map((bank) => {
                    const active = bankName === bank;
                    return (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setBankName(active ? '' : bank)}
                        className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {bank}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Registrando tu cupo...' : FREE_CLASS_OFFER.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Confirmación + Acceso WhatsApp */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
                <span className="mt-2 inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-white">
                  Cupo confirmado · {requestCode}
                </span>
                <h3 className="mt-2 text-base font-extrabold text-emerald-950">
                  ¡Estás inscrito a la clase gratuita de hoy!
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                  Pulsa el botón para recibir el enlace de la sesión de hoy directo en tu WhatsApp ({customerPhone}).
                </p>
                <a
                  href={whatsappAccessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Recibir acceso por WhatsApp
                </a>
              </div>

              {/* Upsell inmediato a la Clase Especializada de 2 Horas (129 Bs) */}
              <div className="rounded-2xl border-2 border-slate-900 bg-slate-900 p-4 text-white shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {SPECIALIZED_CLASS_OFFER.promo}
                  </span>
                  <div className="text-right">
                    <span className="mr-1.5 text-xs text-slate-400 line-through">
                      {SPECIALIZED_CLASS_OFFER.original_price_bs} Bs.
                    </span>
                    <span className="text-lg font-extrabold text-emerald-400">
                      {SPECIALIZED_CLASS_OFFER.price_bs} Bs.
                    </span>
                  </div>
                </div>

                <h4 className="mt-2 text-base font-extrabold">
                  {SPECIALIZED_CLASS_OFFER.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  ¿Quieres ir un paso más allá? Reserva uno de los primeros 20 cupos del taller práctico de 2 horas con <strong className="text-white">asesoría completa incluida</strong> para tu crédito.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    const prefill: FunnelPrefillData = {
                      customerName: customerName.trim(),
                      customerPhone: customerPhone.trim(),
                      creditType,
                      bankName: bankName || undefined,
                    };
                    onClose();
                    onOpenSpecializedClass?.(prefill);
                  }}
                  className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400"
                >
                  <QrCode className="h-4 w-4" />
                  Reservar Clase Especializada (129 Bs.) con QR
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. SpecializedClassQrModal                                                 */
/* -------------------------------------------------------------------------- */

export function SpecializedClassQrModal({
  isOpen,
  onClose,
  calculatorSummary,
  prefill,
}: SpecializedClassQrModalProps) {
  const [customerName, setCustomerName] = useState(prefill?.customerName ?? '');
  const [customerPhone, setCustomerPhone] = useState(prefill?.customerPhone ?? '');
  const [creditType, setCreditType] = useState<CreditType>(
    prefill?.creditType ?? 'vivienda'
  );
  const [bankName, setBankName] = useState(prefill?.bankName ?? '');
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<QROrder | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (prefill?.customerName) setCustomerName(prefill.customerName);
    if (prefill?.customerPhone) setCustomerPhone(prefill.customerPhone);
    if (prefill?.creditType) setCreditType(prefill.creditType);
    if (prefill?.bankName) setBankName(prefill.bankName);
  }, [isOpen, prefill]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedSummary = formatAmortizationSummary(calculatorSummary);
  const creditLabel = getCreditTypeLabel(creditType);

  const handleGenerateQrOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError('Ingresa tu Nombre y WhatsApp para generar tu código de orden QR.');
      return;
    }

    setIsCreatingOrder(true);
    try {
      const { anonId, sessionId } = getOrCreateAnonymousId();
      const caseDescription = [
        `${SPECIALIZED_CLASS_OFFER.title} (${SPECIALIZED_CLASS_OFFER.price_bs} Bs. - ${SPECIALIZED_CLASS_OFFER.promo})`,
        `Crédito: ${creditLabel}`,
        bankName ? `Banco: ${bankName}` : '',
        formattedSummary ? `Simulación: ${formattedSummary}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'qr_order',
          productSlug: SPECIALIZED_CLASS_OFFER.slug,
          sessionId,
          anonymousId: anonId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          bankName: bankName || undefined,
          caseDescription,
          initialStatus: 'pending',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.order) {
        setFormError(data?.error || 'No pudimos generar tu orden QR. Intenta nuevamente.');
        return;
      }

      if (data.session?.id && typeof window !== 'undefined') {
        window.localStorage.setItem('cuotaclara_session_id', data.session.id);
      }

      setCreatedOrder(data.order as QROrder);
    } catch {
      setFormError('Error de conexión al generar el QR. Intenta nuevamente.');
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const handleConfirmPayment = async (receiptNote?: string) => {
    if (!createdOrder) return;
    setIsConfirmingPayment(true);
    setFormError(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: createdOrder.id,
          status: 'awaiting_validation',
          receiptNote: receiptNote || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.order) {
        setCreatedOrder(data.order as QROrder);
      } else {
        setFormError(data?.error || 'No pudimos actualizar el estado de tu pago.');
      }
    } catch {
      setFormError('Error de conexión al confirmar tu pago.');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const whatsappSpecializedUrl = createdOrder
    ? buildAmortizationWhatsAppUrl(
        `Hola Asesor Bancario, generé mi orden ${createdOrder.order_code} para la "${SPECIALIZED_CLASS_OFFER.title}" (${SPECIALIZED_CLASS_OFFER.price_bs} Bs. - ${SPECIALIZED_CLASS_OFFER.promo}). Nombre: ${customerName.trim()} | Crédito: ${creditLabel}${
          bankName ? ` | Banco: ${bankName}` : ''
        }. Adjunto/confirmo mi comprobante.`
      )
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="specialized-class-modal-title"
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              {SPECIALIZED_CLASS_OFFER.promo}
            </span>
            <h2
              id="specialized-class-modal-title"
              className="mt-1.5 text-base font-extrabold leading-snug sm:text-lg"
            >
              {SPECIALIZED_CLASS_OFFER.title} · {SPECIALIZED_CLASS_OFFER.price_bs} Bs.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
            aria-label="Cerrar modal de clase especializada"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!createdOrder ? (
            <form onSubmit={handleGenerateQrOrder} className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-950">
                    Incluye taller de 2 horas + asesoría completa
                  </span>
                  <div className="text-right">
                    <span className="mr-1.5 text-xs text-slate-400 line-through">
                      {SPECIALIZED_CLASS_OFFER.original_price_bs} Bs.
                    </span>
                    <span className="text-base font-extrabold text-emerald-700">
                      {SPECIALIZED_CLASS_OFFER.price_bs} Bs.
                    </span>
                  </div>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-emerald-900">
                  {SPECIALIZED_CLASS_OFFER.includes.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="spec-class-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Nombre completo <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="spec-class-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej. María Fernández"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="spec-class-phone"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="spec-class-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej. 76543210"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Tipo de crédito
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AMORTIZATION_CREDIT_TYPES.map((ct) => {
                    const active = creditType === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setCreditType(ct.id)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {ct.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Banco (opcional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AMORTIZATION_BANKS.map((bank) => {
                    const active = bankName === bank;
                    return (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setBankName(active ? '' : bank)}
                        className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {bank}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={isCreatingOrder}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <QrCode className="h-4 w-4" />
                {isCreatingOrder
                  ? 'Generando orden QR...'
                  : `Generar QR de pago (${SPECIALIZED_CLASS_OFFER.price_bs} Bs.)`}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Promo primeros 20 cupos · Incluye asesoría completa</span>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <QrPaymentCard
                orderCode={createdOrder.order_code}
                amountBs={SPECIALIZED_CLASS_OFFER.price_bs}
                status={createdOrder.status}
                onConfirmPayment={handleConfirmPayment}
                isSubmitting={isConfirmingPayment}
              />

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <a
                href={whatsappSpecializedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
              >
                <MessageCircle className="h-4 w-4 text-[#25D366]" />
                Confirmar reserva {createdOrder.order_code} por WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. CaseAdvisoryModal                                                       */
/* -------------------------------------------------------------------------- */

export function CaseAdvisoryModal({
  isOpen,
  onClose,
  calculatorSummary,
  prefill,
}: CaseAdvisoryModalProps) {
  const [customerName, setCustomerName] = useState(prefill?.customerName ?? '');
  const [customerPhone, setCustomerPhone] = useState(prefill?.customerPhone ?? '');
  const [creditType, setCreditType] = useState<CreditType>(
    prefill?.creditType ?? 'vivienda'
  );
  const [bankName, setBankName] = useState(prefill?.bankName ?? '');
  const [caseDescription, setCaseDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [requestCode, setRequestCode] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (prefill?.customerName) setCustomerName(prefill.customerName);
    if (prefill?.customerPhone) setCustomerPhone(prefill.customerPhone);
    if (prefill?.creditType) setCreditType(prefill.creditType);
    if (prefill?.bankName) setBankName(prefill.bankName);
  }, [isOpen, prefill]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedSummary = formatAmortizationSummary(calculatorSummary);
  const creditLabel = getCreditTypeLabel(creditType);

  const whatsappAdvisoryUrl = buildAmortizationWhatsAppUrl(
    `Hola Asesor Bancario, solicité "${CASE_ADVISORY_OFFER.title}"${
      requestCode ? ` (Código: ${requestCode})` : ''
    }. Nombre: ${customerName.trim()} | Crédito: ${creditLabel}${
      bankName ? ` | Banco: ${bankName}` : ''
    }${caseDescription.trim() ? ` | Caso: ${caseDescription.trim()}` : ''}${
      formattedSummary ? ` | Simulación: ${formattedSummary}` : ''
    }.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError('Ingresa tu Nombre y WhatsApp para asignarte un asesor.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { anonId, sessionId } = getOrCreateAnonymousId();
      const fullSummary = [
        `Crédito: ${creditLabel}`,
        bankName ? `Banco: ${bankName}` : '',
        caseDescription.trim() ? `Caso: ${caseDescription.trim()}` : '',
        formattedSummary ? `Simulación: ${formattedSummary}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'service_request',
          serviceSlug: CASE_ADVISORY_OFFER.slug,
          serviceInterest: CASE_ADVISORY_OFFER.title,
          sessionId,
          anonymousId: anonId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          bankName: bankName || undefined,
          caseDescription: caseDescription.trim() || fullSummary,
          summary: fullSummary,
          quickAnalysis: formattedSummary || undefined,
          whatsappUrl: whatsappAdvisoryUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setFormError(data?.error || 'No pudimos registrar tu solicitud. Intenta nuevamente.');
        return;
      }

      setRequestCode(data.request?.request_code ?? 'REGISTRADO');
    } catch {
      setFormError('Error de conexión al enviar tu caso. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-advisory-modal-title"
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <UserCheck className="h-3.5 w-3.5" />
              {CASE_ADVISORY_OFFER.badge}
            </span>
            <h2
              id="case-advisory-modal-title"
              className="mt-1.5 text-base font-extrabold leading-snug sm:text-lg"
            >
              {CASE_ADVISORY_OFFER.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
            aria-label="Cerrar modal de asesoría"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!requestCode ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                {CASE_ADVISORY_OFFER.subtitle}
              </p>

              {formattedSummary && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                  <span className="font-bold">Tu simulación adjunta:</span>{' '}
                  {formattedSummary}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="advisory-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Nombre completo <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="advisory-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej. Luis Vargas"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="advisory-phone"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="advisory-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej. 76543210"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Tipo de crédito
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AMORTIZATION_CREDIT_TYPES.map((ct) => {
                    const active = creditType === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setCreditType(ct.id)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {ct.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Banco actual
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AMORTIZATION_BANKS.map((bank) => {
                    const active = bankName === bank;
                    return (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setBankName(active ? '' : bank)}
                        className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {bank}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="advisory-case-desc"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Cuéntanos brevemente tu caso
                </label>
                <textarea
                  id="advisory-case-desc"
                  rows={3}
                  value={caseDescription}
                  onChange={(e) => setCaseDescription(e.target.value)}
                  placeholder="Ej. Tengo Bs. 35.000 para amortizar mi crédito de vivienda y quiero saber si me conviene reducir cuota o plazo sin pagar comisión..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Registrando tu caso...' : CASE_ADVISORY_OFFER.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <span className="mt-2 inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-white">
                Caso registrado · {requestCode}
              </span>
              <h3 className="mt-2 text-base font-extrabold text-emerald-950">
                ¡Recibimos tu solicitud de asesoría 1 a 1!
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                Un especialista revisará tu caso y te responderá por WhatsApp ({customerPhone}). Pulsa el botón para iniciar el chat ahora mismo.
              </p>
              <a
                href={whatsappAdvisoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
              >
                <MessageCircle className="h-4 w-4" />
                Confirmar mi caso por WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
