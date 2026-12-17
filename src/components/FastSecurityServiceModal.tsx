'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import QrPaymentCard from '@/components/QrPaymentCard';
import type {
  QROrder,
  SecurityDiagnosticInput,
  SecurityDiagnosticResult,
} from '@/types';

interface CuposResponse {
  slug: string;
  totalCupos: number;
  usados: number;
  disponibles: number;
}

interface FastSecurityServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  diagnosticInput?: SecurityDiagnosticInput | null;
  diagnosticResult?: SecurityDiagnosticResult | null;
  onOpenChatHelp?: () => void;
  initialCupos?: CuposResponse | null;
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

export default function FastSecurityServiceModal({
  isOpen,
  onClose,
  diagnosticInput,
  diagnosticResult,
  onOpenChatHelp,
  initialCupos = null,
}: FastSecurityServiceModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bankName, setBankName] = useState(
    diagnosticInput?.step3.bankName || ''
  );
  const [caseDescription, setCaseDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<QROrder | null>(null);
  const [cupos, setCupos] = useState<CuposResponse | null>(initialCupos);
  const [loadingCupos, setLoadingCupos] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (diagnosticInput?.step3.bankName) {
      setBankName(diagnosticInput.step3.bankName);
    }
  }, [diagnosticInput]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const fetchCupos = async () => {
      setLoadingCupos(true);
      try {
        const res = await fetch(
          '/api/cupos?slug=asesoria-seguridad-asfi',
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = (await res.json()) as CuposResponse;
        if (!cancelled && typeof data.disponibles === 'number') {
          setCupos(data);
        }
      } catch {
        // Keep fallback/previous cupos state
      } finally {
        if (!cancelled) setLoadingCupos(false);
      }
    };

    fetchCupos();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !createdOrder || createdOrder.status !== 'awaiting_validation') {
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
        // Ignore transient network errors during polling
      }
    };

    const timer = setInterval(pollOrder, 4000);
    return () => clearInterval(timer);
  }, [isOpen, createdOrder]);

  if (!isOpen) return null;

  const buildCaseSummary = () => {
    const parts: string[] = ['Asesoría Seguridad Bancaria y Defensa ASFI (Bs 89.-)'];
    if (diagnosticResult) {
      parts.push(
        `Diagnóstico: ${diagnosticResult.riskLabel} (${diagnosticResult.score}/100)`
      );
      if (diagnosticResult.urgentAsfiRecommended) {
        parts.push('Prioridad ASFI recomendada');
      }
    }
    if (caseDescription.trim()) {
      parts.push(`Caso: ${caseDescription.trim()}`);
    }
    return parts.join(' | ');
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerName.trim()) {
      setFormError('Ingresa tu nombre para reservar tu cupo.');
      nameInputRef.current?.focus();
      return;
    }
    if (!customerPhone.trim()) {
      setFormError('Ingresa tu número de WhatsApp para enviarte el acceso y seguimiento.');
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
          productSlug: 'asesoria-seguridad-asfi',
          sessionId: storedSessionId || undefined,
          anonymousId: anonId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          bankName: bankName || undefined,
          caseDescription: buildCaseSummary(),
          initialStatus: 'pending',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.order) {
        setFormError(
          data?.error || 'No pudimos generar tu reserva. Intenta nuevamente.'
        );
        return;
      }

      if (data.session?.id && typeof window !== 'undefined') {
        window.localStorage.setItem('cuotaclara_session_id', data.session.id);
      }

      setCreatedOrder(data.order as QROrder);

      // Refresh live cupos count after creating order
      try {
        const cuposRes = await fetch(
          '/api/cupos?slug=asesoria-seguridad-asfi',
          { cache: 'no-store' }
        );
        if (cuposRes.ok) {
          const cuposData = (await cuposRes.json()) as CuposResponse;
          setCupos(cuposData);
        }
      } catch {
        // Non-blocking refresh
      }
    } catch {
      setFormError('Error de conexión al registrar tu reserva. Intenta de nuevo.');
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
          data?.error || 'No pudimos registrar el comprobante. Intenta de nuevo.'
        );
        return;
      }

      setCreatedOrder(data.order as QROrder);
    } catch {
      setFormError('Error de conexión al enviar tu comprobante.');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const totalCupos = cupos?.totalCupos ?? 50;
  const disponibles = cupos?.disponibles ?? 50;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fast-security-modal-title"
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-800 bg-slate-950 text-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <Sparkles className="h-3 w-3" />
                Servicio Rápido · Bs 89.-
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                <Users className="h-3 w-3" />
                {loadingCupos && !cupos
                  ? 'Consultando cupos...'
                  : `Quedan ${disponibles} de ${totalCupos} cupos`}
              </span>
            </div>
            <h2
              id="fast-security-modal-title"
              className="mt-1.5 text-base font-extrabold tracking-tight text-white sm:text-xl"
            >
              Asesoría Personalizada: Seguridad Bancaria y Defensa ASFI
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label="Cerrar reserva"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:p-6">
          {!createdOrder ? (
            <form onSubmit={handleCreateOrder} className="space-y-4">
              {diagnosticResult && (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-slate-200">
                  <p className="font-bold text-emerald-300">
                    Diagnóstico adjunto: {diagnosticResult.riskLabel} ({diagnosticResult.score}/100)
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-300">
                    {diagnosticResult.summary}
                  </p>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="security-customer-name"
                    className="mb-1.5 block text-xs font-bold text-slate-300"
                  >
                    Nombre completo <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="security-customer-name"
                    ref={nameInputRef}
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej. Carlos Mendoza"
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="security-customer-phone"
                    className="mb-1.5 block text-xs font-bold text-slate-300"
                  >
                    WhatsApp <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="security-customer-phone"
                    ref={phoneInputRef}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej. 76543210"
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-300">
                  Banco principal (opcional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BANKS.map((bank) => {
                    const active = bankName === bank;
                    return (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setBankName(active ? '' : bank)}
                        className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-emerald-500 text-slate-950'
                            : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'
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
                  htmlFor="security-case-description"
                  className="mb-1.5 block text-xs font-bold text-slate-300"
                >
                  Breve descripción de tu situación (opcional)
                </label>
                <textarea
                  id="security-case-description"
                  rows={3}
                  value={caseDescription}
                  onChange={(e) => setCaseDescription(e.target.value)}
                  placeholder="Ej. Recibí una llamada rara con mis datos o quiero resguardar mis ahorros de forma segura..."
                  className="w-full resize-none rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs text-slate-300">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Asesoría independiente:</strong>{' '}
                  No somos un banco ni te pediremos contraseñas, PIN, códigos OTP
                  ni tokens de seguridad.
                </span>
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs font-medium text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isCreatingOrder}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {isCreatingOrder
                    ? 'Generando orden QR...'
                    : 'Reservar cupo y ver QR (Bs 89.-)'}
                </span>
              </button>

              {onOpenChatHelp && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChatHelp();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-emerald-300"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>¿Tienes dudas antes de reservar? Pregunta en el chat</span>
                  </button>
                </div>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              {createdOrder.status === 'pending' && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setCreatedOrder(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Editar mis datos
                  </button>
                  <span className="text-xs text-slate-400">
                    Cupo reservado temporalmente
                  </span>
                </div>
              )}

              {formError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs font-medium text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="text-slate-900">
                <QrPaymentCard
                  orderCode={createdOrder.order_code}
                  amountBs={createdOrder.amount_bs || 89}
                  status={createdOrder.status}
                  onConfirmPayment={handleConfirmPayment}
                  isSubmitting={isConfirmingPayment}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
