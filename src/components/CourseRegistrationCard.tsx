'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import QrPaymentCard from '@/components/QrPaymentCard';
import type { QROrder } from '@/types';

export type CourseTier = 'free' | 'half_off' | 'regular' | 'full';
export type CoursePlanSlug = 'curso-seguridad-bancaria' | 'asesoria-completa-asfi';

export interface CourseCuposState {
  slug: string;
  totalCupos: number;
  usados: number;
  disponibles: number;
  freeTotal: number;
  freeRemaining: number;
  halfOffTotal: number;
  halfOffRemaining: number;
  nextPosition: number;
  currentTier: CourseTier;
  regularPriceBs: number;
  currentPriceBs: number;
}

interface CourseRegistrationCardProps {
  cupos: CourseCuposState | null;
  selectedPlan: CoursePlanSlug;
  onSelectPlan: (plan: CoursePlanSlug) => void;
  onCuposUpdated?: (next: CourseCuposState) => void;
  onOpenChatHelp?: () => void;
}

const BANKS = [
  'BNB',
  'Banco Unión',
  'Mercantil Santa Cruz',
  'BCP',
  'Banco Bisa',
  'Banco FIE',
  'Banco Ganadero',
  'Banco Económico',
  'Otro',
];

function formatBs(amount: number): string {
  if (amount === 0) return 'Bs 0.-';
  if (Number.isInteger(amount)) return `Bs ${amount}.-`;
  return `Bs ${amount.toFixed(2)}`;
}

export default function CourseRegistrationCard({
  cupos,
  selectedPlan,
  onSelectPlan,
  onCuposUpdated,
  onOpenChatHelp,
}: CourseRegistrationCardProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bankName, setBankName] = useState('');
  const [caseDescription, setCaseDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<QROrder | null>(null);
  const [isFreeSpotConfirmed, setIsFreeSpotConfirmed] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const currentTier: CourseTier = cupos?.currentTier ?? 'free';
  const coursePriceBs = cupos?.currentPriceBs ?? 0;
  const isCourseFull = currentTier === 'full';
  const nextPosition = cupos?.nextPosition ?? 1;

  useEffect(() => {
    if (!createdOrder || createdOrder.status !== 'awaiting_validation') {
      return;
    }

    const pollOrder = async () => {
      try {
        const res = await fetch(
          `/api/orders?orderCode=${encodeURIComponent(createdOrder.order_code)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data?.order) {
          setCreatedOrder(data.order as QROrder);
        }
      } catch {
        // Ignore transient polling errors
      }
    };

    const timer = setInterval(pollOrder, 4000);
    return () => clearInterval(timer);
  }, [createdOrder]);

  const refreshCupos = async () => {
    try {
      const res = await fetch('/api/cupos?slug=curso-seguridad-bancaria', {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as CourseCuposState;
      if (typeof data.disponibles === 'number' && onCuposUpdated) {
        onCuposUpdated(data);
      }
    } catch {
      // Non-blocking refresh
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (selectedPlan === 'curso-seguridad-bancaria' && isCourseFull) {
      setFormError(
        'Los cupos del curso están completos. Selecciona la Asesoría Completa 1 a 1 o escríbenos por el chat.'
      );
      return;
    }

    if (!customerName.trim()) {
      setFormError('Ingresa tu nombre completo para reservar tu lugar.');
      nameInputRef.current?.focus();
      return;
    }

    if (!customerPhone.trim()) {
      setFormError(
        'Ingresa tu número de WhatsApp para enviarte el enlace de acceso y confirmación.'
      );
      phoneInputRef.current?.focus();
      return;
    }

    setIsCreatingOrder(true);
    try {
      let anonId = `anon_${Date.now()}`;
      let storedSessionId: string | null = null;
      if (typeof window !== 'undefined') {
        const existingAnon =
          window.localStorage.getItem('cuotaclara_anon_id') ||
          window.localStorage.getItem('ca_anon_id');
        if (existingAnon) {
          anonId = existingAnon;
        } else {
          anonId = `anon_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
        }
        window.localStorage.setItem('cuotaclara_anon_id', anonId);
        storedSessionId = window.localStorage.getItem('cuotaclara_session_id');
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productSlug: selectedPlan,
          sessionId: storedSessionId || undefined,
          anonymousId: anonId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          bankName: bankName || undefined,
          caseDescription: caseDescription.trim() || undefined,
          initialStatus: 'pending',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.order) {
        setFormError(
          data?.error || 'No pudimos registrar tu inscripción. Intenta nuevamente.'
        );
        return;
      }

      if (data.session?.id && typeof window !== 'undefined') {
        window.localStorage.setItem('cuotaclara_session_id', data.session.id);
      }

      const order = data.order as QROrder;
      const instantFree =
        Boolean(data.isFreeSpot) ||
        order.status === 'approved' ||
        order.amount_bs === 0;

      setIsFreeSpotConfirmed(instantFree);
      setCreatedOrder(order);
      await refreshCupos();
    } catch {
      setFormError('Error de conexión al registrar tu cupo. Intenta de nuevo.');
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const handleConfirmPayment = async (receiptNote?: string) => {
    if (!createdOrder) return;
    setFormError(null);
    setIsConfirmingPayment(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: createdOrder.id,
          status: 'awaiting_validation',
          receiptNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.order) {
        setFormError(
          data?.error || 'No pudimos enviar tu aviso de pago. Intenta de nuevo.'
        );
        return;
      }
      setCreatedOrder(data.order as QROrder);
    } catch {
      setFormError('Error de red al confirmar el pago. Intenta de nuevo.');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const handleReset = () => {
    setCreatedOrder(null);
    setIsFreeSpotConfirmed(false);
    setFormError(null);
  };

  const getCourseBadgeText = () => {
    if (currentTier === 'free') return '1.º cupo GRATIS';
    if (currentTier === 'half_off') return '50% OFF · Bs 44.50';
    if (currentTier === 'full') return 'Cupos llenos';
    return 'Bs 89.-';
  };

  const getSubmitButtonLabel = () => {
    if (isCreatingOrder) return 'Registrando tu cupo...';
    if (selectedPlan === 'asesoria-completa-asfi') {
      return 'Reservar Asesoría Completa 1 a 1 (Bs 189.-)';
    }
    if (currentTier === 'free') {
      return 'Reclamar mi 1.º cupo GRATIS (Bs 0.-)';
    }
    if (currentTier === 'half_off') {
      return 'Reservar cupo con 50% OFF (Bs 44.50)';
    }
    if (currentTier === 'full') {
      return 'Cupos del curso agotados';
    }
    return 'Reservar mi cupo al curso (Bs 89.-)';
  };

  const whatsappAccessUrl = createdOrder
    ? `https://wa.me/59167320332?text=${encodeURIComponent(
        `Hola Asesor Bancario, acabo de confirmar mi cupo (${createdOrder.order_code}) para el Curso en Vivo del Viernes 18/12 7:00 PM. Mi nombre es ${createdOrder.customer_name || customerName}.`
      )}`
    : '#';

  return (
    <div
      id="registro-curso"
      className="rounded-3xl border border-emerald-500/35 bg-slate-900/95 p-5 shadow-2xl shadow-black/50 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Inscripción directa · En vivo
          </span>
          <h2 className="mt-2 text-lg font-extrabold text-white sm:text-xl">
            Asegura tu lugar para este Viernes 18/12
          </h2>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-slate-300">
          <Calendar className="h-3.5 w-3.5 text-emerald-400" />
          <span>Viernes 7:00 PM</span>
        </div>
      </div>

      {/* Instant Free Spot Confirmation */}
      {createdOrder && (isFreeSpotConfirmed || createdOrder.status === 'approved') ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <span className="mt-2 inline-block rounded-full bg-emerald-500/20 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
              {createdOrder.amount_bs === 0
                ? '1.º Cupo GRATIS confirmado al instante'
                : 'Inscripción confirmada'}
            </span>
            <h3 className="mt-2 text-lg font-extrabold text-white">
              ¡Tu lugar está asegurado, {createdOrder.customer_name || customerName}!
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              Código de registro:{' '}
              <strong className="text-emerald-300">{createdOrder.order_code}</strong>
            </p>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-left text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Fecha y hora:</strong> Viernes 18
                  de diciembre · 7:00 PM (hora Bolivia UTC-4)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Duración:</strong> 3 horas en vivo
                  + sesión práctica de revisión y reclamos ASFI
                </span>
              </div>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Acceso:</strong> Enviaremos el
                  enlace privado y guía previa a tu WhatsApp{' '}
                  <strong className="text-emerald-300">
                    {createdOrder.customer_phone || customerPhone}
                  </strong>
                  .
                </span>
              </div>
            </div>

            <a
              href={whatsappAccessUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Confirmar asistencia y recibir enlace por WhatsApp</span>
            </a>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Registrar otro cupo</span>
          </button>
        </div>
      ) : createdOrder ? (
        /* Paid Order -> Show QR Payment Card */
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950/90 px-4 py-3 text-xs">
            <div>
              <p className="font-bold text-white">
                {selectedPlan === 'asesoria-completa-asfi'
                  ? 'Asesoría Completa 1 a 1 + Curso 3 Horas'
                  : 'Curso en Vivo de 3 Horas (Viernes 18/12 · 7 PM)'}
              </p>
              <p className="text-slate-400">
                Titular: {createdOrder.customer_name || customerName} · Orden{' '}
                {createdOrder.order_code}
              </p>
            </div>
            <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-sm font-extrabold text-emerald-300">
              {formatBs(createdOrder.amount_bs)}
            </span>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <QrPaymentCard
            orderCode={createdOrder.order_code}
            amountBs={createdOrder.amount_bs}
            status={createdOrder.status}
            onConfirmPayment={handleConfirmPayment}
            isSubmitting={isConfirmingPayment}
          />

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver y editar mis datos</span>
          </button>
        </div>
      ) : (
        /* Registration Form */
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Plan Selector */}
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              1. Elige tu modalidad
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onSelectPlan('curso-seguridad-bancaria')}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                  selectedPlan === 'curso-seguridad-bancaria'
                    ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/50'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">
                    Curso 3 Horas (Viernes 7 PM)
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      currentTier === 'free'
                        ? 'bg-emerald-400 text-slate-950'
                        : currentTier === 'half_off'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {getCourseBadgeText()}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  Clase en vivo + protocolo anti-fraude, intermitencia y reclamo
                  ASFI.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectPlan('asesoria-completa-asfi')}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                  selectedPlan === 'asesoria-completa-asfi'
                    ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/50'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">
                    Asesoría Completa 1 a 1
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                    Bs 189.-
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  Incluye el curso + revisión directa de tu caso y redacción de
                  reclamo Banco/ASFI.
                </p>
              </button>
            </div>
          </div>

          {/* Live Spot Tier Indicator */}
          {selectedPlan === 'curso-seguridad-bancaria' && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-xs">
              {currentTier === 'free' ? (
                <p className="font-semibold text-emerald-300">
                  ¡Aún disponible! Estás tomando el{' '}
                  <strong className="text-white">Cupo #{nextPosition} GRATIS</strong>{' '}
                  (Bs 0.-, confirmación inmediata sin QR).
                </p>
              ) : currentTier === 'half_off' ? (
                <p className="font-semibold text-amber-300">
                  Tramo promocional activo: tu lugar es el{' '}
                  <strong className="text-white">
                    Cupo #{nextPosition} con 50% OFF (Bs 44.50)
                  </strong>
                  . Quedan {cupos?.halfOffRemaining ?? 5} cupos a mitad de precio.
                </p>
              ) : currentTier === 'regular' ? (
                <p className="font-semibold text-slate-200">
                  Tarifa regular activa:{' '}
                  <strong className="text-emerald-300">Bs 89.-</strong> (quedan{' '}
                  {cupos?.disponibles ?? 0} cupos disponibles).
                </p>
              ) : (
                <p className="font-semibold text-rose-300">
                  Los cupos del curso están agotados. Puedes reservar la{' '}
                  <strong className="text-white">Asesoría Completa 1 a 1</strong>{' '}
                  arriba.
                </p>
              )}
            </div>
          )}

          {/* Fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="course-customer-name"
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                Nombre completo *
              </label>
              <input
                ref={nameInputRef}
                id="course-customer-name"
                type="text"
                autoComplete="name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ej: Carlos Mendoza"
                className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="course-customer-phone"
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                WhatsApp *
              </label>
              <input
                ref={phoneInputRef}
                id="course-customer-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Ej: 71234567"
                className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="course-bank-name"
              className="mb-1 block text-xs font-semibold text-slate-300"
            >
              Banco en Bolivia
            </label>
            <select
              id="course-bank-name"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              <option value="">Selecciona tu banco (opcional)</option>
              {BANKS.map((bank) => (
                <option key={bank} value={bank}>
                  {bank}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="course-case-description"
              className="mb-1 block text-xs font-semibold text-slate-300"
            >
              Cuéntanos qué te pasó o qué te preocupa (tu caso)
            </label>
            <textarea
              id="course-case-description"
              rows={3}
              value={caseDescription}
              onChange={(e) => setCaseDescription(e.target.value)}
              placeholder="Ej: Tuve una transferencia retenida por intermitencia, recibí un SMS sospechoso, o quiero blindar mi celular antes de fin de año..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={
              isCreatingOrder ||
              (selectedPlan === 'curso-seguridad-bancaria' && isCourseFull)
            }
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{getSubmitButtonLabel()}</span>
          </button>

          <div className="flex flex-col items-center justify-between gap-2 pt-1 text-[11px] text-slate-400 sm:flex-row">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              Sin contraseñas, PIN ni códigos OTP
            </span>
            {onOpenChatHelp && (
              <button
                type="button"
                onClick={onOpenChatHelp}
                className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-emerald-200 hover:underline"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>¿Dudas? Pregunta en el chat</span>
              </button>
            )}
          </div>
        </form>
      )}

      {/* Trust footer inside card */}
      <div className="mt-4 flex items-center justify-center gap-1.5 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>
          Asesoría financiera independiente · Bolivia ·{' '}
          {selectedPlan === 'curso-seguridad-bancaria' && coursePriceBs === 0
            ? 'Acceso inmediato'
            : 'Pago seguro por QR Simple'}
        </span>
      </div>
    </div>
  );
}
