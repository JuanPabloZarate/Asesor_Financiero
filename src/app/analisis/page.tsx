'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import ChatWidget, { type DiagnosticPayload } from '@/components/ChatWidget';
import ExpressRequestModal from '@/components/ExpressRequestModal';
import type { DiagnosticInput, DiagnosticResult } from '@/types';

const STORAGE_KEY = 'credito_asesor_analisis';

function computeLocalAnalysis(
  installmentInput: number,
  increaseInput: number
): { input: DiagnosticInput; result: DiagnosticResult } {
  const installment = Math.max(200, installmentInput || 3200);
  const increase = Math.max(0, increaseInput || 0);
  const pct = installment > 0 ? Number(((increase / installment) * 100).toFixed(1)) : 0;

  const minSave = Math.round(Math.max(increase * 0.45, installment * 0.06) / 10) * 10;
  let maxSave = Math.round(Math.max(increase * 0.9, installment * 0.16) / 10) * 10;
  if (minSave > maxSave) {
    maxSave = minSave + 80;
  }
  const annualMax = Math.round((maxSave * 12) / 50) * 50;

  const viability: 'alta' | 'media' | 'baja' =
    pct >= 6 || increase >= 150
      ? 'alta'
      : pct >= 2 || increase >= 50
      ? 'media'
      : 'baja';

  const viabilityLabel =
    viability === 'alta'
      ? 'Viabilidad Alta de Ajuste / Reclamo'
      : viability === 'media'
      ? 'Viabilidad Media de Optimización'
      : 'Revisión Preventiva Recomendada';

  const input: DiagnosticInput = {
    currentInstallmentBs: installment,
    increaseAmountBs: increase,
    increasePercent: pct,
    currency: 'BOB',
  };

  const result: DiagnosticResult = {
    viability,
    viabilityLabel,
    estimatedMonthlySavingsMinBs: minSave,
    estimatedMonthlySavingsMaxBs: maxSave,
    estimatedAnnualSavingsMaxBs: annualMax,
    likelyCauses: [
      'Variación en la TRe (Tasa de Referencia del BCB, Ley N° 393 y RNSF de ASFI): se ajusta según el costo promedio de depósitos del sistema y modifica créditos a tasa variable.',
      'Recálculo del seguro de desgravamen o primas de cesantía/comisiones aplicadas sin desglose claro.',
      'Seguros accesorios o ajustes sin respaldo contractual, sujetos a reclamo formal en Punto de Reclamo (PRM) ante el banco y ASFI.',
    ],
    recommendedAction:
      'Escanea tu plan de pagos y pagos iniciales con un experto para validar reclamo ASFI o reprogramación y verificar la cobertura de tu seguro.',
    hookSummary: `Podrías bajar entre ${minSave} y ${maxSave} Bs. al mes si validamos la causa exacta con un escaneo de tu plan de pagos.`,
    recommendedProductSlug: 'diagnostico-express-cuota',
  };

  return { input, result };
}

function AnalisisContent() {
  const searchParams = useSearchParams();
  const cuotaParam = searchParams.get('cuota');
  const aumentoParam = searchParams.get('aumento');

  const parsedCuota = cuotaParam ? Number(cuotaParam) : NaN;
  const parsedAumento = aumentoParam ? Number(aumentoParam) : NaN;

  const initialCuota = Number.isFinite(parsedCuota) && parsedCuota > 0 ? parsedCuota : 3000;
  const initialAumento = Number.isFinite(parsedAumento) && parsedAumento >= 0 ? parsedAumento : 300;

  const [analysis, setAnalysis] = useState<{
    input: DiagnosticInput;
    result: DiagnosticResult;
  }>(() => computeLocalAnalysis(initialCuota, initialAumento));

  const [expressModalOpen, setExpressModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [showRecalcForm, setShowRecalcForm] = useState(false);
  const [cuotaInput, setCuotaInput] = useState(String(initialCuota));
  const [aumentoInput, setAumentoInput] = useState(String(initialAumento));

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as {
          input?: DiagnosticInput;
          result?: DiagnosticResult;
        };
        if (stored?.input && stored?.result) {
          const matchesQuery =
            !cuotaParam ||
            (stored.input.currentInstallmentBs === initialCuota &&
              (stored.input.increaseAmountBs ?? 0) === initialAumento);

          if (matchesQuery) {
            setAnalysis({ input: stored.input, result: stored.result });
            setCuotaInput(String(stored.input.currentInstallmentBs || initialCuota));
            setAumentoInput(String(stored.input.increaseAmountBs ?? initialAumento));
            return;
          }
        }
      }
    } catch {
      // Ignore sessionStorage errors and keep local calculation
    }

    setAnalysis(computeLocalAnalysis(initialCuota, initialAumento));
    setCuotaInput(String(initialCuota));
    setAumentoInput(String(initialAumento));
  }, [cuotaParam, initialCuota, initialAumento]);

  const handleRecalculateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextCuota = Math.max(200, Number(cuotaInput.replace(/\D/g, '')) || 3000);
    const nextAumento = Math.max(0, Number(aumentoInput.replace(/\D/g, '')) || 0);
    const nextAnalysis = computeLocalAnalysis(nextCuota, nextAumento);
    setAnalysis(nextAnalysis);
    setCuotaInput(String(nextCuota));
    setAumentoInput(String(nextAumento));
    setShowRecalcForm(false);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextAnalysis));
    } catch {
      // Ignore sessionStorage errors
    }
  };

  const { input, result } = analysis;
  const currentInstallment = input.currentInstallmentBs || 3000;
  const increaseAmount = input.increaseAmountBs ?? 0;
  const totalWithIncrease = currentInstallment + increaseAmount;

  const maxRegulatoryIncreaseBs = Math.max(
    50,
    Math.round((currentInstallment * 0.06) / 10) * 10
  );
  const isObservable = increaseAmount > maxRegulatoryIncreaseBs;

  const newInstallment = Math.max(
    100,
    totalWithIncrease - result.estimatedMonthlySavingsMaxBs
  );

  const diagnosticPayload: DiagnosticPayload = {
    input,
    result,
    requestId: 1,
    startNewConversation: true,
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand/logo-ab-dark.svg"
              alt="Logo Asesor Bancario"
              className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
            />
            <span className="truncate text-base font-extrabold tracking-tight text-slate-900">
              Asesor Bancario
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/informacion"
              className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Cómo funciona
            </Link>
            <Link
              href="/admin"
              className="hidden min-h-[44px] items-center rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 sm:inline-flex"
            >
              Panel Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-20 pt-5 sm:pb-16 sm:pt-12">
        <div className="mx-auto max-w-5xl space-y-5 px-4 sm:space-y-8 sm:px-6">
          {/* Top Breadcrumb + Title */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-emerald-700 hover:text-emerald-800 sm:min-h-0 sm:text-xs"
              >
                <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span>Volver al simulador</span>
              </Link>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:mt-2 sm:text-3xl">
                ¿Qué pasó con tu cuota?
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Subió de{' '}
                <strong className="text-slate-900">
                  {currentInstallment.toLocaleString('es-BO')} Bs.
                </strong>{' '}
                a{' '}
                <strong className="text-slate-900">
                  {totalWithIncrease.toLocaleString('es-BO')} Bs.
                </strong>
                , un alza de{' '}
                <strong className="text-slate-900">
                  +{increaseAmount.toLocaleString('es-BO')} Bs. al mes
                </strong>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                  isObservable
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                <Sparkles
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isObservable ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                />
                <span>
                  {isObservable
                    ? 'Observable · Fuera de rango'
                    : 'Dentro de rango · Revisable'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowRecalcForm((prev) => !prev)}
                aria-expanded={showRecalcForm}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-100 active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{showRecalcForm ? 'Cerrar ajuste' : 'Ajustar montos'}</span>
              </button>
            </div>
          </div>

          {/* Inline quick-recalculate form for mobile/desktop */}
          {showRecalcForm && (
            <form
              onSubmit={handleRecalculateSubmit}
              className="animate-fade-slide-up rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs sm:p-5"
            >
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                Ajustar montos de tu cuota
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                <div>
                  <label
                    htmlFor="recalc-cuota"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Cuota anterior (Bs.)
                  </label>
                  <input
                    id="recalc-cuota"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    enterKeyHint="next"
                    required
                    value={cuotaInput}
                    onChange={(e) => setCuotaInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Ej. 3000"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="recalc-aumento"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Subida mensual (Bs.)
                  </label>
                  <input
                    id="recalc-aumento"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    enterKeyHint="done"
                    required
                    value={aumentoInput}
                    onChange={(e) => setAumentoInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Ej. 300"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-slate-800 active:scale-[0.99]"
                >
                  Actualizar análisis
                </button>
              </div>
            </form>
          )}

          {/* 1. Prominent Initial Verdict & Legal/TRe Explanation (First Thing Read) */}
          <section
            aria-label="Diagnóstico inicial de cuota"
            className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-8"
          >
            <div className="flex items-start gap-3 sm:gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl sm:h-11 sm:w-11 ${
                  isObservable
                    ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                }`}
              >
                <ShieldAlert className="h-5 w-5" />
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Diagnóstico de cuota · Referencia BCB y ASFI
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    {isObservable
                      ? 'Tu cuota subió por encima de lo habitual y es observable'
                      : 'Tu cuota subió dentro del rango habitual, pero conviene revisarla'}
                  </h2>
                </div>

                <div className="space-y-3 text-sm leading-relaxed text-slate-700">
                  <p>
                    Tu cuota pasó de{' '}
                    <strong className="text-slate-900">
                      {currentInstallment.toLocaleString('es-BO')} Bs.
                    </strong>{' '}
                    a{' '}
                    <strong className="text-slate-900">
                      {totalWithIncrease.toLocaleString('es-BO')} Bs.
                    </strong>
                    , un incremento de{' '}
                    <strong className="text-slate-900">
                      +{increaseAmount.toLocaleString('es-BO')} Bs. al mes
                    </strong>
                    .
                    {!isObservable &&
                      ' Conviene verificar si hubo aviso previo y desglose claro.'}
                  </p>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <span className="font-bold text-slate-900">
                      Aumento máximo regulado aproximado:
                    </span>{' '}
                    hasta{' '}
                    <strong className="text-emerald-700">
                      +{maxRegulatoryIncreaseBs.toLocaleString('es-BO')} Bs. al mes
                    </strong>{' '}
                    (tu cuota debería llegar como máximo a{' '}
                    <strong className="text-slate-900">
                      ~{(currentInstallment + maxRegulatoryIncreaseBs).toLocaleString('es-BO')} Bs.
                    </strong>
                    ).
                    {isObservable && (
                      <span className="font-semibold text-amber-800">
                        {' '}
                        Tu aumento actual supera este margen referencial.
                      </span>
                    )}
                  </div>

                  <p>
                    <strong className="text-slate-900">¿Por qué revisarlo?</strong> Según la{' '}
                    <strong className="text-slate-900">Ley N° 393</strong>, el{' '}
                    <strong className="text-slate-900">DS N° 5776</strong> y la normativa de{' '}
                    <strong className="text-slate-900">ASFI</strong>, los bancos no pueden subir tu
                    tasa de forma unilateral ni sumar seguros o cargos sin respaldo en tu contrato y
                    aviso previo. Además, la{' '}
                    <strong className="text-slate-900">TRe del BCB</strong> en bolivianos casi no se
                    movió en diciembre 2026, por lo que un alza fuerte suele venir de recargos en
                    seguros o cobros adicionales que puedes reclamar ante el banco y{' '}
                    <strong className="text-slate-900">ASFI</strong>.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Value Proposition (Calm Soft Light Proposal Palette) */}
          <section className="rounded-3xl border border-emerald-200 bg-white p-4 text-slate-900 shadow-xs sm:p-8">
            <div className="space-y-4 sm:space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Diagnóstico Express · Plan de alivio
                </span>
                <h2 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Te asesoramos
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  Volver a la misma cuota o bajar{' '}
                  <strong className="text-emerald-700">
                    ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs.
                  </strong>
                  , teniendo tu cuota mensual de:{' '}
                  <strong className="text-slate-900">
                    ~{newInstallment.toLocaleString('es-BO')} Bs.
                  </strong>{' '}
                  ¿Cómo lo lograremos?:
                </p>
              </div>

              {/* Core Concise Proposal in Bs. */}
              <div className="space-y-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-sm text-slate-700 sm:p-4">
                <p>
                  <strong className="text-slate-900">
                    Hoy tu cuota subió {increaseAmount.toLocaleString('es-BO')} Bs.
                  </strong>{' '}
                  y pagas{' '}
                  <strong className="text-slate-900">
                    {totalWithIncrease.toLocaleString('es-BO')} Bs. al mes
                  </strong>
                  .
                </p>
                <p>
                  <strong className="text-emerald-800">
                    Con nosotros puedes bajar a ~{newInstallment.toLocaleString('es-BO')} Bs. al mes
                  </strong>{' '}
                  con un ahorro de{' '}
                  <strong className="text-emerald-800">
                    ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs. cada mes
                  </strong>
                  .
                </p>
                <p>
                  <strong className="text-slate-900">
                    Ahorro anual estimado de ~{result.estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')} Bs.
                  </strong>
                </p>
              </div>

              {/* Quick reachable mobile CTA */}
              <div className="sm:hidden">
                <button
                  type="button"
                  onClick={() => setExpressModalOpen(true)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
                >
                  <span>Llenar mis datos y pagar QR (Bs. 49)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* 5 Concise Benefits */}
              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-slate-900">Auditoría de cuota y tasa:</strong>{' '}
                    Revisamos tu plan de pagos con datos del banco, TRe del BCB y la normativa de ASFI.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-slate-900">Opciones de compra de deuda:</strong>{' '}
                    Identificamos bancos con menor tasa de interés para migrar tu crédito y tener mejores opciones.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-slate-900">Revisión de seguros:</strong>{' '}
                    Detectamos seguros adicionales o recargos que puedes dar de baja, y reclamar condonaciones.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-slate-900">Reprogramación o Refinanciamiento:</strong>{' '}
                    Con el mismo banco, con mejores condiciones de pago.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-slate-900">Estudio completo de tu seguro:</strong>{' '}
                    Realizamos un estudio completo de tu seguro y qué cubre.
                  </span>
                </li>
              </ul>
            </div>
          </section>

          {/* 3. Final Payment & Service Request Card */}
          <section
            aria-label="Pago y solicitud del servicio"
            className="rounded-3xl border border-emerald-200 bg-white p-4 shadow-xs sm:p-8"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Inversión única
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold text-slate-900">Bs. 49</span>
                  <span className="text-base font-bold text-slate-400 line-through">
                    Bs. 90
                  </span>
                </div>
                <p className="max-w-xl text-xs leading-relaxed text-slate-600">
                  Garantía total: si no encontramos una mejora o ruta clara de alivio para tu cuota, te devolvemos tus Bs. 49.
                </p>
              </div>

              <div className="sm:shrink-0">
                <button
                  type="button"
                  onClick={() => setExpressModalOpen(true)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] sm:w-auto sm:py-4"
                >
                  <span>Llenar mis datos y pagar QR</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white pb-24 pt-6 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:gap-4 sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} Asesor Bancario · Asesoría Financiera Independiente.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:underline">
              Simulador
            </Link>
            <Link href="/informacion" className="inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:underline">
              Cómo funciona
            </Link>
            <Link href="/admin" className="inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:underline">
              Panel Admin &amp; Validación QR
            </Link>
          </div>
        </div>
      </footer>

      <ExpressRequestModal
        isOpen={expressModalOpen}
        onClose={() => setExpressModalOpen(false)}
        diagnosticInput={input}
        diagnosticResult={result}
        onOpenChatHelp={() => setChatOpen(true)}
      />

      <ChatWidget
        isOpen={chatOpen}
        onOpenChange={setChatOpen}
        diagnosticPayload={diagnosticPayload}
      />
    </div>
  );
}

export default function AnalisisPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-600">
          Cargando análisis de tu cuota...
        </div>
      }
    >
      <AnalisisContent />
    </Suspense>
  );
}
