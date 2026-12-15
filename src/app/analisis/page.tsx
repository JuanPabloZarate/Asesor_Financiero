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
  const currentInstallment = input.currentInstallmentBs || 3000;
  const increaseAmount = input.increaseAmountBs ?? 0;
  const totalWithIncrease = currentInstallment + increaseAmount;
  const increasePct =
    currentInstallment > 0
      ? Number(((increaseAmount / currentInstallment) * 100).toFixed(1))
      : 0;

  const maxRegulatoryIncreaseBs = Math.max(
    50,
    Math.round((currentInstallment * 0.06) / 10) * 10
  );
  const maxRegulatoryTotalBs = currentInstallment + maxRegulatoryIncreaseBs;
  const isObservable = increaseAmount > maxRegulatoryIncreaseBs;
  const excessBs = Math.max(0, increaseAmount - maxRegulatoryIncreaseBs);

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
                </strong>{' '}
                (+{increaseAmount.toLocaleString('es-BO')} Bs./mes · +{increasePct}%).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                  isObservable
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                <Sparkles
                  className={`h-3.5 w-3.5 ${
                    isObservable ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                />
                {isObservable
                  ? 'Observable · Fuera del rango habitual'
                  : 'Dentro de rango · Revisable en tasa y seguros'}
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

          {/* 1. Prominent Initial Verdict & Legal/TRe Explanation (First Thing Read) */}
          <section
            aria-label="Diagnóstico inicial de cuota"
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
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
                    Evaluación preliminar · Referencia normativa y BCB
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    {isObservable
                      ? 'Tu cuota es observable y está fuera del rango de cambio'
                      : 'Tu cuota está dentro del rango de cambio habitual, pero es revisable'}
                  </h2>
                </div>

                <div className="space-y-3 text-sm leading-relaxed text-slate-700">
                  <p>
                    {isObservable ? (
                      <>
                        Tu cuota mensual pasó de{' '}
                        <strong className="text-slate-900">
                          {currentInstallment.toLocaleString('es-BO')} Bs.
                        </strong>{' '}
                        a{' '}
                        <strong className="text-slate-900">
                          {totalWithIncrease.toLocaleString('es-BO')} Bs.
                        </strong>{' '}
                        (+{increaseAmount.toLocaleString('es-BO')} Bs./mes, equivalente a{' '}
                        <strong className="text-slate-900">+{increasePct}%</strong>), superando el
                        tope referencial estimado de{' '}
                        <strong className="text-slate-900">
                          ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
                        </strong>{' '}
                        en aproximadamente{' '}
                        <strong className="text-amber-800">
                          ~{excessBs.toLocaleString('es-BO')} Bs./mes
                        </strong>
                        .
                      </>
                    ) : (
                      <>
                        Tu cuota mensual pasó de{' '}
                        <strong className="text-slate-900">
                          {currentInstallment.toLocaleString('es-BO')} Bs.
                        </strong>{' '}
                        a{' '}
                        <strong className="text-slate-900">
                          {totalWithIncrease.toLocaleString('es-BO')} Bs.
                        </strong>{' '}
                        (+{increaseAmount.toLocaleString('es-BO')} Bs./mes, equivalente a{' '}
                        <strong className="text-slate-900">+{increasePct}%</strong>), ubicándose
                        dentro del tope referencial estimado de{' '}
                        <strong className="text-slate-900">
                          ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
                        </strong>{' '}
                        Aun así, conviene verificar si hubo notificación previa y desglose claro.
                      </>
                    )}
                  </p>

                  <p>
                    <strong className="text-slate-900">¿Por qué es clave revisarlo?</strong> Bajo la{' '}
                    <strong className="text-slate-900">Ley N° 393</strong> (Ley de Servicios
                    Financieros), el <strong className="text-slate-900">DS N° 5776</strong> y la{' '}
                    <strong className="text-slate-900">RNSF de ASFI</strong>, las entidades no pueden
                    aplicar alzas unilaterales de tasa en créditos vigentes ni incorporar seguros o
                    cargos sin respaldo contractual y aviso oportuno. En créditos a tasa variable, la{' '}
                    <strong className="text-slate-900">TRe del BCB</strong> en moneda nacional (Bs.)
                    para <strong className="text-slate-900">diciembre 2026</strong> (datos de
                    referencia del 10/12/2026) se sitúa en{' '}
                    <strong className="text-slate-900">3,78%</strong>, apenas{' '}
                    <strong className="text-slate-900">+0,01 puntos porcentuales</strong> frente a
                    noviembre 2026 (3,77%) y <strong className="text-slate-900">+0,12 pp</strong> en
                    12 meses frente a diciembre 2025 (3,66%). Una variación tan acotada en la TRe
                    suele indicar que el alza proviene de ajustes de primas (desgravamen o cesantía)
                    o cobros accesorios que pueden observarse en el{' '}
                    <strong className="text-slate-900">Punto de Reclamo (PRM)</strong> del banco y
                    ante <strong className="text-slate-900">ASFI</strong>.
                  </p>

                  <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    <strong className="text-slate-800">Nota de estimación inicial (MVP):</strong>{' '}
                    estos cálculos utilizan la serie referencial local de la TRe del BCB (diciembre
                    2026: MN 3,78% · ME 3,19% · UFV 3,40%) y son orientativos hasta validar tu
                    contrato, plan de pagos y la publicación oficial vigente.
                  </p>
                </div>

                {/* Integrated Key Numbers */}
                <div
                  aria-label="Cifras clave de tu cuota"
                  className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-3"
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Cuota anterior
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-800">
                      {currentInstallment.toLocaleString('es-BO')} Bs.
                    </p>
                    <p className="text-xs text-slate-500">Monto previo al incremento</p>
                  </div>

                  <div className="sm:border-l sm:border-slate-200 sm:pl-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Tope referencial estimado
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-emerald-700">
                      ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
                    </p>
                    <p className="text-xs text-slate-600">
                      Hasta +~{maxRegulatoryIncreaseBs.toLocaleString('es-BO')} Bs. (~6% habitual)
                    </p>
                  </div>

                  <div className="sm:border-l sm:border-slate-200 sm:pl-4">
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        isObservable ? 'text-amber-800' : 'text-slate-600'
                      }`}
                    >
                      Cuota actual
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900">
                      {totalWithIncrease.toLocaleString('es-BO')} Bs.
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      +{increaseAmount.toLocaleString('es-BO')} Bs./mes (+{increasePct}%)
                    </p>
                  </div>
                </div>

                {/* 3 Possible Causes */}
                <ul className="space-y-2 pt-1 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>
                      <strong className="text-slate-900">Ajuste de tasa (TRe del BCB):</strong>{' '}
                      Solo aplica si tu crédito es a tasa variable y ya terminó tu periodo de tasa fija.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>
                      <strong className="text-slate-900">Desgravamen o cesantía:</strong>{' '}
                      Recálculo de la prima del seguro sobre tu saldo deudor.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span>
                      <strong className="text-slate-900">Seguros o cargos adicionales:</strong>{' '}
                      Coberturas accesorias no obligatorias que puedes dar de baja o reclamar vía PRM y ASFI.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* 2. Value Proposition + CTA (Calm Soft Light Proposal Palette) */}
          <section className="rounded-3xl border border-emerald-200 bg-white p-6 text-slate-900 shadow-xs sm:p-8">
            <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Propuesta inicial de mejora · Diagnóstico Express
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Alivia tu cuota y valida si te cobran de más
                  </h2>
                </div>

                {/* Projected Monthly & Annual Savings */}
                <div className="grid grid-cols-2 gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4">
                  <div>
                    <p className="text-xs font-medium text-slate-600">
                      Ahorro mensual proyectado
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-emerald-700 sm:text-3xl">
                      ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs.
                      <span className="text-xs font-semibold text-slate-500">/mes</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Cuota estimada:{' '}
                      <strong className="text-slate-900">
                        ~{newInstallment.toLocaleString('es-BO')} Bs.
                      </strong>
                    </p>
                  </div>
                  <div className="border-l border-emerald-200 pl-4">
                    <p className="text-xs font-medium text-slate-600">
                      Ahorro anual proyectado
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                      {result.estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')} Bs.
                      <span className="text-xs font-semibold text-slate-500">/año</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      De {currentAnnualBs.toLocaleString('es-BO')} a{' '}
                      <strong className="text-emerald-700">
                        ~{newAnnualBs.toLocaleString('es-BO')} Bs.
                      </strong>
                    </p>
                  </div>
                </div>

                {/* 4 Concise Benefits */}
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong className="text-slate-900">Auditoría de cuota y tasa:</strong>{' '}
                      Revisamos tu plan de pagos frente a la TRe del BCB y la RNSF de ASFI.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong className="text-slate-900">Opciones de compra de deuda:</strong>{' '}
                      Identificamos bancos con menor cuota para migrar tu crédito.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong className="text-slate-900">Revisión de seguros:</strong>{' '}
                      Detectamos seguros adicionales o recargos que puedes dar de baja.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong className="text-slate-900">Ruta lista ante PRM y ASFI:</strong>{' '}
                      Pasos claros para reclamo formal o reprogramación en menos de 24h.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Right CTA Card */}
              <div className="rounded-2xl border border-emerald-200 bg-slate-50 p-6 lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Precio de lanzamiento
                </p>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold text-slate-900">Bs. 45</span>
                  <span className="text-base font-bold text-slate-400 line-through">
                    Bs. 90
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Garantía 100%: si no encontramos una mejora o ruta clara de alivio para tu cuota, te devolvemos tus Bs. 45.
                </p>

                <div className="mt-5 space-y-3">
                  <button
                    type="button"
                    onClick={() => setExpressModalOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <span>Solicitar Diagnóstico Express · Bs. 45</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    <MessageSquare className="h-4 w-4 text-emerald-600" />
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
