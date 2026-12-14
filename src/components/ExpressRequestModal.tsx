'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  MessageCircle,
  MessageSquare,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EXPRESS_PRODUCT } from '@/data/knowledgeBase';
import type { CreditType, DiagnosticInput, DiagnosticResult, QROrder } from '@/types';

interface ExpressRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  diagnosticInput: DiagnosticInput | null;
  diagnosticResult: DiagnosticResult | null;
  onOpenChatHelp?: () => void;
}

type ModalPhase = 'form' | 'verifying' | 'approved' | 'pending_sent';

const BANKS = [
  'BNB',
  'Banco Unión',
  'Mercantil Santa Cruz',
  'BCP',
  'Banco Bisa',
  'Banco FIE',
  'Banco Ganadero',
  'Otro',
];

const CREDIT_TYPES: { id: CreditType; label: string }[] = [
  { id: 'vivienda', label: 'Vivienda' },
  { id: 'consumo', label: 'Consumo' },
  { id: 'pyme', label: 'PyME / Micro' },
  { id: 'vehiculo', label: 'Vehículo' },
  { id: 'otro', label: 'Otro' },
];

const GOALS = [
  'Bajar mi cuota mensual',
  'Reclamo TRe / ASFI',
  'Revisar seguro',
  'Compra de deuda',
];

const VERIFICATION_SECONDS = 30;
const MAX_UPLOAD_BYTES = 280 * 1024;

function generateFallbackQrMatrix(seedStr: string): boolean[][] {
  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );

  const drawFinder = (startR: number, startC: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[startR + r][startC + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (
        (r < 8 && c < 8) ||
        (r < 8 && c >= size - 8) ||
        (r >= size - 8 && c < 8)
      ) {
        continue;
      }
      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= r * 31 + c * 17;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = Math.abs(hash) % 10 < 5;
    }
  }
  return matrix;
}

async function compressImageToDataUrl(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return resolve(undefined);
      if (result.length <= MAX_UPLOAD_BYTES) return resolve(result);

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(undefined);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        resolve(compressed.length <= MAX_UPLOAD_BYTES ? compressed : undefined);
      };
      img.onerror = () => resolve(undefined);
      img.src = result;
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

export default function ExpressRequestModal({
  isOpen,
  onClose,
  diagnosticInput,
  diagnosticResult,
  onOpenChatHelp,
}: ExpressRequestModalProps) {
  const [phase, setPhase] = useState<ModalPhase>('form');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bankName, setBankName] = useState('');
  const [creditType, setCreditType] = useState<CreditType>(
    diagnosticInput?.creditType ?? 'vivienda'
  );
  const [selectedGoals, setSelectedGoals] = useState<string[]>([
    'Bajar mi cuota mensual',
  ]);
  const [customComment, setCustomComment] = useState('');
  const [receiptNote, setReceiptNote] = useState('');

  const [paymentPlanFileName, setPaymentPlanFileName] = useState<string | undefined>();
  const [paymentPlanFileData, setPaymentPlanFileData] = useState<string | undefined>();
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customQrError, setCustomQrError] = useState(false);

  const [createdOrder, setCreatedOrder] = useState<QROrder | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(VERIFICATION_SECONDS);
  const [copiedCode, setCopiedCode] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const customQrUrl = process.env.NEXT_PUBLIC_QR_IMAGE_URL || '/qr-pago.png';
  const fallbackMatrix = useMemo(
    () => generateFallbackQrMatrix('CREDITO-ASESOR-EXPRESS-45'),
    []
  );

  // Sync creditType if diagnosticInput updates while closed
  useEffect(() => {
    if (diagnosticInput?.creditType) {
      setCreditType(diagnosticInput.creditType);
    }
  }, [diagnosticInput]);

  // Close on Escape when not in active verification
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'verifying') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, onClose]);

  // 30-second countdown & polling during 'verifying'
  useEffect(() => {
    if (phase !== 'verifying' || !createdOrder) return;

    const countdownTimer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownTimer);
          setPhase((current) => (current === 'verifying' ? 'pending_sent' : current));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const pollOrder = async () => {
      try {
        const res = await fetch(
          `/api/orders?orderCode=${encodeURIComponent(createdOrder.order_code)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const latestStatus = data?.order?.status;
        if (latestStatus === 'approved') {
          setCreatedOrder(data.order);
          setPhase('approved');
        }
      } catch {
        // Ignore transient network errors during polling
      }
    };

    const pollTimer = setInterval(pollOrder, 3000);

    return () => {
      clearInterval(countdownTimer);
      clearInterval(pollTimer);
    };
  }, [phase, createdOrder]);

  if (!isOpen) return null;

  const toggleGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadNotice(null);
    if (!file) return;

    setPaymentPlanFileName(file.name);

    if (file.type.startsWith('image/')) {
      const compressed = await compressImageToDataUrl(file);
      if (compressed) {
        setPaymentPlanFileData(compressed);
      } else {
        setPaymentPlanFileData(undefined);
        setUploadNotice(
          'La imagen es muy pesada para envío directo; la adjuntaremos por nombre y podrás enviarla por WhatsApp.'
        );
      }
    } else if (file.size <= MAX_UPLOAD_BYTES) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPaymentPlanFileData(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setPaymentPlanFileData(undefined);
      setUploadNotice(
        'PDF registrado por nombre (supera 280 KB). Podrás enviarlo directo en el botón de WhatsApp al finalizar.'
      );
    }

    e.target.value = '';
  };

  const clearAttachment = () => {
    setPaymentPlanFileName(undefined);
    setPaymentPlanFileData(undefined);
    setUploadNotice(null);
  };

  const buildStructuredCaseDescription = () => {
    const parts: string[] = [];
    const creditLabel =
      CREDIT_TYPES.find((c) => c.id === creditType)?.label ?? creditType;
    parts.push(`Crédito: ${creditLabel}`);
    if (selectedGoals.length > 0) {
      parts.push(`Objetivo: ${selectedGoals.join(', ')}`);
    }
    if (diagnosticInput) {
      parts.push(
        `Cuota base: ${diagnosticInput.currentInstallmentBs} Bs. (+${diagnosticInput.increaseAmountBs ?? 0} Bs.)`
      );
    }
    if (customComment.trim()) {
      parts.push(`Requerimiento: ${customComment.trim()}`);
    }
    return parts.join(' | ');
  };

  const handleSubmitAndVerify = async () => {
    setFormError(null);
    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError(
        'Ingresa tu Nombre y WhatsApp para asociar tu pago QR y enviarte el análisis.'
      );
      nameInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const anonId =
        typeof window !== 'undefined'
          ? window.localStorage.getItem('ca_anon_id') ||
            `anon_${Date.now()}`
          : `anon_${Date.now()}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonymousId: anonId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          bankName: bankName || undefined,
          caseDescription: buildStructuredCaseDescription(),
          paymentPlanFileName,
          paymentPlanFileData,
          receiptNote: receiptNote.trim() || undefined,
          initialStatus: 'awaiting_validation',
          diagnosticContext: diagnosticInput
            ? { ...diagnosticInput, ...diagnosticResult }
            : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.order) {
        setFormError(
          data?.error || 'No pudimos registrar tu solicitud. Intenta nuevamente.'
        );
        setIsSubmitting(false);
        return;
      }

      setCreatedOrder(data.order as QROrder);
      setSecondsLeft(VERIFICATION_SECONDS);
      setPhase('verifying');
    } catch {
      setFormError('Error de conexión al enviar tu solicitud. Intenta de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyOrderCode = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(createdOrder.order_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard errors in non-HTTPS contexts
    }
  };

  const whatsappUrl = createdOrder
    ? `https://wa.me/59167320332?text=${encodeURIComponent(
        `Hola Crédito Asesor, envié mi solicitud ${createdOrder.order_code} (${
          phase === 'approved' ? 'Pagado' : 'Pendiente de validación'
        }) por Bs. ${EXPRESS_PRODUCT.price_bs}. Nombre: ${customerName.trim()}${
          bankName ? ` | Banco: ${bankName}` : ''
        }.`
      )}`
    : '#';

  const progressPct = Math.round(
    ((VERIFICATION_SECONDS - secondsLeft) / VERIFICATION_SECONDS) * 100
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="express-modal-title"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header con Valor del Diagnóstico */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-900 px-5 py-4 text-white sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <Sparkles className="h-3 w-3" />
                Solicitud Rápida en 1 Paso
              </span>
              {diagnosticResult && (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                  Ahorro estimado: ~
                  {diagnosticResult.estimatedMonthlySavingsMaxBs.toLocaleString(
                    'es-BO'
                  )}{' '}
                  Bs./mes (
                  {diagnosticResult.estimatedAnnualSavingsMaxBs.toLocaleString(
                    'es-BO'
                  )}{' '}
                  Bs./año)
                </span>
              )}
            </div>
            <h2
              id="express-modal-title"
              className="mt-1.5 text-lg font-extrabold tracking-tight sm:text-xl"
            >
              Asesoría Personalizada + Auditoría de Plan de Pagos
            </h2>
          </div>

          {phase !== 'verifying' && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 p-2 text-slate-300 transition hover:bg-white/20 hover:text-white"
              aria-label="Cerrar solicitud"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Columna Izquierda: Guía de Mejor Análisis + Plan de Pagos + Datos */}
            <div className="space-y-4 lg:col-span-7">
              {/* Guía visual de Mejor Análisis */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-900">
                  ¿Cómo logramos el mejor análisis para tu crédito?
                </p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Con tu plan de pagos y estos datos rápidos, nuestro equipo revisa 3 puntos clave:
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100">
                    <p className="text-[11px] font-extrabold text-slate-900">
                      1. Tasa y TRe BCB
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      Validamos si la subida de tu cuota coincide con la TRe oficial.
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100">
                    <p className="text-[11px] font-extrabold text-slate-900">
                      2. Seguro de deuda
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      Detectamos recargos o primas de desgravamen excesivas.
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-emerald-100">
                    <p className="text-[11px] font-extrabold text-slate-900">
                      3. Ruta de ahorro
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      Definimos reclamo ASFI, reprogramación o compra de deuda.
                    </p>
                  </div>
                </div>
              </div>

              {/* Escaneo / Carga de Plan de Pagos */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      Escanea o sube tu Plan de Pagos (Recomendado)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Foto legible de tu última boleta/plan o PDF.
                    </p>
                  </div>
                  {paymentPlanFileName && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      Adjunto
                    </span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelected}
                  className="hidden"
                />

                {!paymentPlanFileName ? (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={phase !== 'form'}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50/40 disabled:opacity-60"
                    >
                      <Upload className="h-4 w-4 text-emerald-600" />
                      Subir foto o PDF
                    </button>
                    <button
                      type="button"
                      disabled={phase !== 'form'}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50/40 disabled:opacity-60"
                    >
                      <Camera className="h-4 w-4 text-emerald-600" />
                      Escanear con cámara
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {paymentPlanFileData?.startsWith('data:image/') ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={paymentPlanFileData}
                          alt="Vista previa del plan de pagos"
                          className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                          <FileText className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {paymentPlanFileName}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          Listo para revisión del asesor
                        </p>
                      </div>
                    </div>
                    {phase === 'form' && (
                      <button
                        type="button"
                        onClick={clearAttachment}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Quitar archivo"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}

                {uploadNotice && (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                    {uploadNotice}
                  </p>
                )}
              </div>

              {/* Datos mínimos + Selectores rápidos */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Nombre completo <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      type="text"
                      disabled={phase !== 'form'}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ej. María Fernández"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      WhatsApp <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      disabled={phase !== 'form'}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Ej. 76543210"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Tipo de crédito */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Tipo de crédito
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CREDIT_TYPES.map((ct) => {
                      const active = creditType === ct.id;
                      return (
                        <button
                          key={ct.id}
                          type="button"
                          disabled={phase !== 'form'}
                          onClick={() => setCreditType(ct.id)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          } disabled:opacity-60`}
                        >
                          {ct.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Banco */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Tu banco actual (opcional)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {BANKS.map((bank) => {
                      const active = bankName === bank;
                      return (
                        <button
                          key={bank}
                          type="button"
                          disabled={phase !== 'form'}
                          onClick={() =>
                            setBankName(active ? '' : bank)
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          } disabled:opacity-60`}
                        >
                          {bank}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Objetivo */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    ¿Qué priorizamos en tu análisis?
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {GOALS.map((goal) => {
                      const active = selectedGoals.includes(goal);
                      return (
                        <button
                          key={goal}
                          type="button"
                          disabled={phase !== 'form'}
                          onClick={() => toggleGoal(goal)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          } disabled:opacity-60`}
                        >
                          {goal}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Requerimiento personalizado */}
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Comentario o requerimiento personalizado (opcional)
                  </label>
                  <textarea
                    rows={2}
                    disabled={phase !== 'form'}
                    value={customComment}
                    onChange={(e) => setCustomComment(e.target.value)}
                    placeholder="Ej. Mi cuota subió hace 2 meses sin aviso, o quiero saber si conviene cambiarme de banco..."
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            {/* Columna Derecha: Pago QR en el mismo paso + Verificación 30s */}
            <div className="flex flex-col justify-between lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                      <QrCode className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Pago QR Simple Bolivia
                      </p>
                      <p className="text-xs font-extrabold text-slate-900">
                        {createdOrder
                          ? `Orden ${createdOrder.order_code}`
                          : 'Paso único de solicitud'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-slate-400 line-through">
                      {EXPRESS_PRODUCT.original_price_bs} Bs.
                    </span>
                    <span className="text-xl font-extrabold text-emerald-700">
                      {EXPRESS_PRODUCT.price_bs} Bs.
                    </span>
                  </div>
                </div>

                {phase === 'form' && (
                  <div className="mt-3.5 space-y-3">
                    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white p-3">
                      {!customQrError ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={customQrUrl}
                          alt="Código QR Simple Bolivia Bs. 45"
                          className="h-40 w-40 object-contain"
                          onError={() => setCustomQrError(true)}
                        />
                      ) : (
                        <svg
                          viewBox="0 0 21 21"
                          className="h-40 w-40"
                          role="img"
                          aria-label="Código QR Simple Bolivia Bs. 45"
                        >
                          <rect width="21" height="21" fill="#ffffff" />
                          {fallbackMatrix.map((row, r) =>
                            row.map((cell, c) =>
                              cell ? (
                                <rect
                                  key={`${r}-${c}`}
                                  x={c}
                                  y={r}
                                  width={1}
                                  height={1}
                                  fill="#0f172a"
                                />
                              ) : null
                            )
                          )}
                        </svg>
                      )}
                      <p className="mt-2 text-center text-[11px] leading-snug text-slate-600">
                        Escanea desde cualquier app bancaria de Bolivia (BNB, Unión, Mercantil, BCP, Bisa, FIE, Ganadero o Yape).
                      </p>
                    </div>

                    <input
                      type="text"
                      value={receiptNote}
                      onChange={(e) => setReceiptNote(e.target.value)}
                      placeholder="Opcional: Nro. de referencia o titular del abono"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                    />

                    {formError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                        {formError}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSubmitAndVerify}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      {isSubmitting
                        ? 'Registrando solicitud...'
                        : 'Ya pagué y enviar solicitud'}
                    </button>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>
                        Garantía 100%: si no hay mejora, devolvemos tus Bs. 45.
                      </span>
                    </div>
                  </div>
                )}

                {phase === 'verifying' && createdOrder && (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
                    <Clock className="mx-auto h-9 w-9 animate-pulse text-amber-600" />
                    <h3 className="mt-2 text-sm font-extrabold text-amber-950">
                      Estamos verificando tu pago...
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-amber-800">
                      Validando el abono de{' '}
                      <strong>{EXPRESS_PRODUCT.price_bs} Bs.</strong> para tu
                      orden <strong>{createdOrder.order_code}</strong>.
                    </p>

                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] font-bold text-amber-900">
                        <span>Verificación automática</span>
                        <span>{secondsLeft}s</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-amber-200">
                        <div
                          className="h-full rounded-full bg-amber-600 transition-all duration-1000"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <p className="mt-3 text-[11px] text-amber-700">
                      No cierres esta ventana. Si tarda más de 30s, enviaremos tu solicitud en estado Pendiente para confirmación por WhatsApp.
                    </p>
                  </div>
                )}

                {phase === 'approved' && createdOrder && (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                    <span className="mt-2 inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-white">
                      Estado: Pagado
                    </span>
                    <h3 className="mt-2 text-sm font-extrabold text-emerald-950">
                      ¡Pago confirmado y solicitud enviada!
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                      Tu orden <strong>{createdOrder.order_code}</strong> fue
                      confirmada. Ya estamos analizando tu caso y te contactaremos a tu WhatsApp{' '}
                      <strong>{customerPhone}</strong>.
                    </p>
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyOrderCode}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-emerald-200 hover:bg-emerald-100/50"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            {createdOrder.order_code}
                          </>
                        )}
                      </button>
                    </div>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Continuar por WhatsApp
                    </a>
                  </div>
                )}

                {phase === 'pending_sent' && createdOrder && (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-amber-600" />
                    <span className="mt-2 inline-block rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-white">
                      Estado: Pendiente
                    </span>
                    <h3 className="mt-2 text-sm font-extrabold text-amber-950">
                      ¡Solicitud enviada con éxito!
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-amber-900">
                      Registramos tu orden <strong>{createdOrder.order_code}</strong>{' '}
                      en estado <strong>Pendiente</strong> de validación bancaria. Apenas confirmemos el abono, te enviaremos tu análisis a tu WhatsApp{' '}
                      <strong>{customerPhone}</strong>.
                    </p>
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyOrderCode}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-amber-200 hover:bg-amber-100/50"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            {createdOrder.order_code}
                          </>
                        )}
                      </button>
                    </div>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Enviar comprobante o dudas por WhatsApp
                    </a>
                  </div>
                )}
              </div>

              {onOpenChatHelp && phase === 'form' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChatHelp();
                  }}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  ¿Tienes dudas antes de pagar? Habla con el asistente
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
