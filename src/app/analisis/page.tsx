'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MessageSquare,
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
      'Seguros accesorios o ajustes sin respaldo contractual, sujetos a reclamo formal en Punto de Reclamo (PR) ante el banco y ASFI.',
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

  const initialCuota = Number.isFinite(parsedCuota) && parsedCuota > 0 ? parsedCuota : 3200;
  const initialAumento = Number.isFinite(parsedAumento) && parsedAumento >= 0 ? parsedAumento : 280;

  const [analysis, setAnalysis] = useState<{
    input: DiagnosticInput;
    result: DiagnosticResult;
  }>(() => computeLocalAnalysis(initialCuota, initialAumento));

  const [expressModalOpen, setExpressModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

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
            return;
          }
        }
      }
    } catch {
      // Ignore sessionStorage errors and keep local calculation
    }

    setAnalysis(computeLocalAnalysis(initialCuota, initialAumento));
  }, [cuotaParam, initialCuota, initialAumento]);

  const { input, result } = analysis;
  const currentInstallment = input.currentInstallmentBs || 3200;
  const increaseAmount = input.increaseAmountBs ?? 0;
  const totalWithIncrease = currentInstallment + increaseAmount;

  const treMaxBs =
    increaseAmount > 0
      ? Math.min(
          increaseAmount,
          Math.max(50, Math.round((increaseAmount * 0.65) / 10) * 10)
        )
      : Math.round((currentInstallment * 0.05) / 10) * 10;
  const insuranceEstBs =
    increaseAmount > 0
      ? Math.max(20, Math.round((increaseAmount * 0.25) / 10) * 10)
      : Math.max(20, Math.round((currentInstallment * 0.025) / 10) * 10);
  const accidentInsuranceEstBs =
    increaseAmount > 0
      ? Math.max(20, Math.round((increaseAmount * 0.15) / 10) * 10)
      : 30;
  const maxRegulatoryIncreaseBs =
    treMaxBs + insuranceEstBs + accidentInsuranceEstBs;
  const maxRegulatoryTotalBs = currentInstallment + maxRegulatoryIncreaseBs;

  const newInstallment = Math.max(
    100,
    totalWithIncrease - result.estimatedMonthlySavingsMaxBs
  );
  const currentAnnualBs = totalWithIncrease * 12;
  const newAnnualBs = newInstallment * 12;

  const diagnosticPayload: DiagnosticPayload = {
    input,
    result,
    requestId: 1,
    startNewConversation: true,
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/brand/logo-ca-dark.svg"
              alt="Logo Crédito Asesor"
              className="h-9 w-9 rounded-xl shadow-sm"
            />
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              Crédito Asesor
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/informacion"
              className="text-sm font-semibold text-slate-600 transition hover:text-slate-900"
            >
              Cómo funciona
            </Link>
            <Link
              href="/admin"
              className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 sm:inline-flex"
            >
              Panel Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-16 pt-8 sm:pt-12">
        <div className="mx-auto max-w-5xl space-y-8 px-4 sm:px-6">
          {/* Top Breadcrumb + Title */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Volver al simulador</span>
              </Link>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Análisis detallado de tu cuota de crédito
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Tu cuota subió de{' '}
                <strong className="text-slate-900">
                  {currentInstallment.toLocaleString('es-BO')} Bs.
                </strong>{' '}
                a{' '}
                <strong className="text-slate-900">
                  {totalWithIncrease.toLocaleString('es-BO')} Bs.
                </strong>{' '}
                (+{increaseAmount.toLocaleString('es-BO')} Bs./mes).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                {result.viabilityLabel}
              </span>
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Recalcular</span>
              </Link>
            </div>
          </div>

          {/* 1. Summary Cards: Cuota anterior vs Máximo regulatorio vs Cuota actual */}
          <section aria-label="Resumen de cuotas" className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Cuota anterior
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-800 sm:text-3xl">
                {currentInstallment.toLocaleString('es-BO')} Bs.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Monto base previo al incremento
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Máximo regulatorio estimado
              </p>
              <p className="mt-2 text-2xl font-extrabold text-emerald-700 sm:text-3xl">
                ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
              </p>
              <p className="mt-1 text-xs text-emerald-900/80">
                Tope referencial (+~{maxRegulatoryIncreaseBs.toLocaleString('es-BO')} Bs.)
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Cuota actual
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                {totalWithIncrease.toLocaleString('es-BO')} Bs.
              </p>
              <p className="mt-1 text-xs font-semibold text-amber-900">
                Incremento de +{increaseAmount.toLocaleString('es-BO')} Bs./mes
              </p>
            </div>
          </section>

          {/* 2. Breakdown of Possible Causes */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                  Desglose de posibles causas del aumento
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  ASFI prohíbe alzas unilaterales en créditos vigentes (DS 5776 / Ley 393). Este es el desglose estimado de los conceptos que suelen explicar el ajuste:
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    1. TRe (BCB / Ley 393)
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    ~{treMaxBs.toLocaleString('es-BO')} Bs.
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Aplica solo si tu crédito tiene tasa variable (TRe + Spread fijo) y ya venció el periodo de tasa fija inicial.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    2. Desgravamen / Cesantía
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    ~{insuranceEstBs.toLocaleString('es-BO')} Bs.
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Recálculo de prima sobre saldo deudor o ajuste de cobertura que debe estar respaldado en tu póliza y plan de pagos.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    3. Seguros adicionales
                  </span>
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                    ~{accidentInsuranceEstBs.toLocaleString('es-BO')} Bs.
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Seguros de accidentes o cargos accesorios no obligatorios que puedes dar de baja o reclamar si no los autorizaste.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-700">
              Si tu cuota subió por encima del tope regulatorio o incluye{' '}
              <strong className="text-slate-900">diferimientos o ajustes sin respaldo</strong>,
              puede proceder un <strong className="text-slate-900">Punto de Reclamo (PR)</strong>{' '}
              ante tu banco y escalamiento a ASFI.
            </div>
          </section>

          {/* 3. Value Proposition + CTA */}
          <section className="rounded-3xl bg-slate-900 p-6 text-white shadow-xl sm:p-8">
            <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Diagnóstico Express con tus datos reales
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    Alivia tu cuota y valida si te cobran de más
                  </h2>
                </div>

                {/* Projected Monthly & Annual Savings */}
                <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-800 bg-slate-800/50 p-4">
                  <div>
                    <p className="text-xs font-medium text-slate-300">
                      Ahorro mensual proyectado
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-emerald-400 sm:text-3xl">
                      ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs.
                      <span className="text-xs font-semibold text-slate-400">/mes</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Cuota estimada:{' '}
                      <strong className="text-white">
                        ~{newInstallment.toLocaleString('es-BO')} Bs.
                      </strong>
                    </p>
                  </div>
                  <div className="border-l border-slate-700 pl-4">
                    <p className="text-xs font-medium text-slate-300">
                      Ahorro anual proyectado
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                      {result.estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')} Bs.
                      <span className="text-xs font-semibold text-slate-400">/año</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      De {currentAnnualBs.toLocaleString('es-BO')} a{' '}
                      <strong className="text-emerald-300">
                        ~{newAnnualBs.toLocaleString('es-BO')} Bs.
                      </strong>
                    </p>
                  </div>
                </div>

                {/* 4 Concise Benefits */}
                <ul className="space-y-2.5 text-sm text-slate-200">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong className="text-white">Auditoría de cuota y tasa:</strong>{' '}
                      Revisamos tu plan de pagos para confirmar si hay cobro excesivo.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong className="text-white">Opciones de compra de deuda:</strong>{' '}
                      Identificamos bancos con menor cuota para migrar tu crédito.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong className="text-white">Revisión de seguros:</strong>{' '}
                      Detectamos seguros adicionales o recargos que puedes dar de baja.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong className="text-white">Ruta lista ante banco y ASFI:</strong>{' '}
                      Pasos claros para reclamo formal o reprogramación en menos de 24h.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Right CTA Card */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-6 lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Precio de lanzamiento
                </p>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold text-white">Bs. 45</span>
                  <span className="text-base font-bold text-slate-400 line-through">
                    Bs. 90
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Garantía 100%: si no encontramos una mejora o ruta clara de alivio para tu cuota, te devolvemos tus Bs. 45.
                </p>

                <div className="mt-5 space-y-3">
                  <button
                    type="button"
                    onClick={() => setExpressModalOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-400"
                  >
                    <span>Solicitar Diagnóstico Express · Bs. 45</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-xs font-bold text-white transition hover:bg-slate-800"
                  >
                    <MessageSquare className="h-4 w-4 text-emerald-400" />
                    <span>Tengo dudas · Hablar con un asesor</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white pb-24 pt-8 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} Crédito Asesor · Asesoría Financiera Independiente.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/" className="font-semibold text-slate-700 hover:underline">
              Simulador
            </Link>
            <Link href="/informacion" className="font-semibold text-slate-700 hover:underline">
              Cómo funciona
            </Link>
            <Link href="/admin" className="font-semibold text-slate-700 hover:underline">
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
