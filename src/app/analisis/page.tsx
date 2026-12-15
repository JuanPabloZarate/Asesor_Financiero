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
                </strong>
                , un alza de{' '}
                <strong className="text-slate-900">
                  +{increaseAmount.toLocaleString('es-BO')} Bs. al mes
                </strong>
                .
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

          {/* 2. Value Proposition + CTA (Calm Soft Light Proposal Palette) */}
          <section className="rounded-3xl border border-emerald-200 bg-white p-6 text-slate-900 shadow-xs sm:p-8">
            <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Diagnóstico Express · Plan de alivio
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Te asesoramos
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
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
                <div className="space-y-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-sm text-slate-700">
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

                {/* Projected Monthly & Annual Savings */}
                <div className="grid grid-cols-2 gap-4 rounded-2xl border border-emerald-200/80 bg-slate-50/80 p-4">
                  <div>
                    <p className="text-xs font-medium text-slate-600">
                      Cuota estimada con nosotros
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-emerald-700 sm:text-3xl">
                      ~{newInstallment.toLocaleString('es-BO')} Bs.
                      <span className="text-xs font-semibold text-slate-500">/mes</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Hoy pagas{' '}
                      <strong className="text-slate-900">
                        {totalWithIncrease.toLocaleString('es-BO')} Bs.
                      </strong>
                    </p>
                  </div>
                  <div className="border-l border-emerald-200 pl-4">
                    <p className="text-xs font-medium text-slate-600">
                      Ahorro anual estimado
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                      ~{result.estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')} Bs.
                      <span className="text-xs font-semibold text-slate-500">/año</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Baja{' '}
                      <strong className="text-emerald-700">
                        ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs. al mes
                      </strong>
                    </p>
                  </div>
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

              {/* Right CTA Card */}
              <div className="rounded-2xl border border-emerald-200 bg-slate-50 p-6 lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Precio
                </p>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold text-slate-900">Bs. 49</span>
                  <span className="text-base font-bold text-slate-400 line-through">
                    Bs. 90
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Garantía total: si no encontramos una mejora o ruta clara de alivio para tu cuota, te devolvemos tus Bs. 49.
                </p>

                <div className="mt-5 space-y-3">
                  <button
                    type="button"
                    onClick={() => setExpressModalOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <span>Solicitar Diagnóstico Express · Bs. 49</span>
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

          {/* 3. ¿Cómo lo haremos? — Plan de Rescate en 3 Frentes */}
          <section
            aria-label="Cómo lo haremos"
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <div className="flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Proceso transparente · Entrega en menos de 24h
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                  ¿Cómo lo haremos? Tu Plan de Rescate en 3 Frentes
                </h2>
              </div>
              <span className="inline-flex w-fit items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                Todo incluido por Bs. 49
              </span>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-sm font-extrabold text-white">
                  1
                </span>
                <h3 className="mt-3 text-base font-extrabold text-slate-900">
                  Auditoría de Seguros
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Revisamos si tienes pagos de <strong className="text-slate-900">seguro de desgravamen que no cumple</strong> con tu cobertura y detectamos <strong className="text-slate-900">seguros adicionales opcionales</strong> que ya puedes dejar de pagar para bajar tu cuota desde el próximo mes.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-sm font-extrabold text-white">
                  2
                </span>
                <h3 className="mt-3 text-base font-extrabold text-slate-900">
                  Nota ante Banco / ASFI
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Preparamos tu <strong className="text-slate-900">nota formal de verificación de cuota</strong> lista para presentar en el Punto de Reclamo (PRM) de tu banco y, de corresponder, escalar a la <strong className="text-slate-900">ASFI</strong> con respaldo técnico.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-sm font-extrabold text-white">
                  3
                </span>
                <h3 className="mt-3 text-base font-extrabold text-slate-900">
                  Bancos para Compra de Deuda
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Cruzamos tu caso con opciones vigentes del sistema financiero para mostrarte <strong className="text-slate-900">qué bancos pueden comprar tu deuda</strong> con una mejor tasa y cuánto bajaría tu cuota real.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5 sm:flex-row sm:items-center">
              <div className="space-y-1 text-xs text-slate-700">
                <p>
                  <strong className="text-slate-900">¿Qué necesitas enviar?</strong> Solo foto o PDF de tu{' '}
                  <strong className="text-slate-900">Plan de Pagos actual</strong> y tu{' '}
                  <strong className="text-slate-900">último comprobante de cuota</strong>.
                </p>
                <p>
                  <strong className="text-slate-900">¿Qué recibes en &lt;24h?</strong> Informe de ahorro + lista de bancos candidatos + nota lista para presentar.{' '}
                  <span className="text-slate-600">
                    (Si luego prefieres que nosotros hagamos la gestión completa por ti, puedes activar el acompañamiento opcional por Bs. 250).
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpressModalOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <span>Iniciar por Bs. 49</span>
                <ArrowRight className="h-4 w-4" />
              </button>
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
