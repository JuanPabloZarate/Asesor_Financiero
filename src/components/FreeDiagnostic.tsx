'use client';

import React, { useState } from 'react';
import {
  Calculator,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { FINANCIAL_NEWS_BOLIVIA } from '@/data/knowledgeBase';
import type { DiagnosticInput, DiagnosticResult } from '@/types';

interface FreeDiagnosticProps {
  onStartExpressChat: (input: DiagnosticInput, result: DiagnosticResult) => void;
}

const INSTALLMENT_PRESETS = [
  { value: 1500, label: '1.500' },
  { value: 2500, label: '2.500' },
  { value: 3500, label: '3.500' },
  { value: 5000, label: '5.000' },
  { value: 7000, label: '7.000' },
];

const INCREASE_BS_PRESETS = [150, 300, 500, 800];
const INCREASE_PCT_PRESETS = [5, 10, 15, 25];

function localFallbackDiagnostic(input: DiagnosticInput): DiagnosticResult {
  const installment = Math.max(200, input.currentInstallmentBs || 2500);
  const increase =
    input.increaseAmountBs !== undefined && input.increaseAmountBs > 0
      ? input.increaseAmountBs
      : input.increasePercent && input.increasePercent > 0
      ? Math.round((installment * input.increasePercent) / 100)
      : 0;
  const pct = increase > 0 ? (increase / installment) * 100 : 0;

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

  const likelyCauses: string[] = [
    'Variación en la TRe (Tasa de Referencia del BCB, Ley N° 393 y RNSF de ASFI): se ajusta mensualmente según el costo promedio de depósitos del sistema y modifica créditos a tasa variable (TRe + Spread fijo).',
    'Recálculo del seguro de desgravamen (que cubre el saldo de tu deuda ante fallecimiento o invalidez total y permanente) o primas de cesantía/comisiones aplicadas sin desglose claro.',
    'Diferimiento de pago o ajuste en seguros: sujeto a revisión y reclamación formal ingresando tu Punto de Reclamo (PR) ante el banco y escalamiento a ASFI.',
  ];

  return {
    viability,
    viabilityLabel,
    estimatedMonthlySavingsMinBs: minSave,
    estimatedMonthlySavingsMaxBs: maxSave,
    estimatedAnnualSavingsMaxBs: annualMax,
    likelyCauses,
    financialNews: FINANCIAL_NEWS_BOLIVIA,
    recommendedAction:
      'Escanea tu plan de pagos y pagos iniciales con un experto para validar reclamo ASFI o reprogramación + verificación sencilla de tu seguro.',
    hookSummary: `Podrías bajar entre ${minSave} y ${maxSave} Bs. al mes si validamos la causa exacta con un escaneo de tu plan de pagos.`,
    recommendedProductSlug: 'diagnostico-express-cuota',
  };
}

export default function FreeDiagnostic({
  onStartExpressChat,
}: FreeDiagnosticProps) {
  const [currentInstallmentBs, setCurrentInstallmentBs] = useState<string>('3200');
  const [increaseMode, setIncreaseMode] = useState<'bs' | 'pct'>('bs');
  const [increaseValue, setIncreaseValue] = useState<string>('280');
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [lastInput, setLastInput] = useState<DiagnosticInput | null>(null);

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    const installmentNum = Number(currentInstallmentBs) || 2500;
    const rawIncrease = Number(increaseValue) || 0;

    const increaseAmountBs =
      increaseMode === 'bs'
        ? rawIncrease
        : Math.round((installmentNum * rawIncrease) / 100);
    const increasePercent =
      increaseMode === 'pct'
        ? rawIncrease
        : installmentNum > 0
        ? Number(((rawIncrease / installmentNum) * 100).toFixed(1))
        : 0;

    const payload: DiagnosticInput = {
      currentInstallmentBs: installmentNum,
      increaseAmountBs,
      increasePercent,
      currency: 'BOB',
    };

    setLoading(true);
    setLastInput(payload);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'diagnostic',
          diagnosticInput: payload,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.diagnostic) {
          setResult(data.diagnostic as DiagnosticResult);
          setLoading(false);
          return;
        }
      }
    } catch {
      // Fallback to local calculation if API is unreachable
    }

    setResult(localFallbackDiagnostic(payload));
    setLoading(false);
  };

  const handleModeSwitch = (mode: 'bs' | 'pct') => {
    setIncreaseMode(mode);
    if (mode === 'bs' && Number(increaseValue) <= 30) {
      setIncreaseValue('300');
    } else if (mode === 'pct' && Number(increaseValue) > 100) {
      setIncreaseValue('10');
    }
  };

  const currentInstallment = lastInput?.currentInstallmentBs || 2500;
  const increaseAmount = lastInput?.increaseAmountBs ?? 0;
  const totalWithIncrease = currentInstallment + increaseAmount;
  const newInstallment = result
    ? Math.max(
        100,
        totalWithIncrease - result.estimatedMonthlySavingsMaxBs
      )
    : 0;

  // Estimaciones aproximadas transparentes para el diagnóstico inicial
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
  const currentAnnualBs = totalWithIncrease * 12;
  const newAnnualBs = newInstallment * 12;

  return (
    <div
      id="diagnostico-gratis"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-7"
    >
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
              ¿Subió tu cuota? · Gratis en 60 seg
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              Verifica el cambio y descubre cómo solucionarlo
            </h2>
          </div>
        </div>
      </div>

      {!result ? (
        <form onSubmit={handleCalculate} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="cuota-actual"
                className="block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                1. ¿Cuál era tu cuota anterior? (Bs.)
              </label>
              <span className="text-[11px] font-medium text-slate-400">
                Toca o escribe un monto aprox.
              </span>
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {INSTALLMENT_PRESETS.map((preset) => {
                const isSelected = Number(currentInstallmentBs) === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setCurrentInstallmentBs(String(preset.value))}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60'
                    }`}
                  >
                    {preset.label} Bs.
                  </button>
                );
              })}
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                Bs.
              </span>
              <input
                id="cuota-actual"
                type="number"
                min={100}
                max={200000}
                required
                value={currentInstallmentBs}
                onChange={(e) => setCurrentInstallmentBs(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-3.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                placeholder="Ej. 3200 (aprox.)"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="aumento-cuota"
                className="block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                2. ¿Cuánto te subieron la cuota?
              </label>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('bs')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    increaseMode === 'bs'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  En Bs.
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('pct')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    increaseMode === 'pct'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  En %
                </button>
              </div>
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {(increaseMode === 'bs' ? INCREASE_BS_PRESETS : INCREASE_PCT_PRESETS).map(
                (preset) => {
                  const isSelected = Number(increaseValue) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setIncreaseValue(String(preset))}
                      className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60'
                      }`}
                    >
                      {increaseMode === 'bs' ? `+${preset} Bs.` : `+${preset}%`}
                    </button>
                  );
                }
              )}
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                {increaseMode === 'bs' ? '+Bs.' : '+%'}
              </span>
              <input
                id="aumento-cuota"
                type="number"
                min={0}
                max={increaseMode === 'bs' ? 50000 : 200}
                step={increaseMode === 'pct' ? '0.5' : '1'}
                required
                value={increaseValue}
                onChange={(e) => setIncreaseValue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-12 pr-3.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                placeholder={
                  increaseMode === 'bs' ? 'Ej. 280 (aprox.)' : 'Ej. 10 (aprox.)'
                }
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-70"
          >
            <Sparkles className="h-5 w-5" />
            {loading ? 'Analizando el cambio en tu cuota...' : 'Verificar si el aumento es correcto'}
          </button>

          <p className="text-center text-[11px] text-slate-500">
            Montos aproximados · Válido para cualquier crédito en Bolivia · Sin registro previo
          </p>
        </form>
      ) : (
        <div className="animate-fade-slide-up space-y-4">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setResult(null)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Recalcular
            </button>
          </div>

          {/* 1. Título con su cuota + Gráfico inicial (sin asesoría) + Suma regulatoria y desglose */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-base font-extrabold leading-snug text-slate-900 sm:text-lg">
              Tu cuota subió a{' '}
              <span className="text-slate-950 underline decoration-emerald-500/60 decoration-2 underline-offset-4">
                {totalWithIncrease.toLocaleString('es-BO')} Bs.
              </span>{' '}
              y es observable
            </h3>

            {/* Montos totales iniciales (Antes vs Tope regulatorio vs Actual) */}
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-center">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Antes
                </p>
                <p className="text-sm font-extrabold text-slate-700 sm:text-base">
                  {currentInstallment.toLocaleString('es-BO')} Bs.
                </p>
              </div>
              <div className="border-x border-slate-100 px-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                  Máx. regulatorio
                </p>
                <p className="text-sm font-extrabold text-emerald-700 sm:text-base">
                  ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                  Actual
                </p>
                <p className="text-sm font-extrabold text-slate-950 sm:text-base">
                  {totalWithIncrease.toLocaleString('es-BO')} Bs.
                </p>
              </div>
            </div>

            {/* Máximo regulatorio sumado y desglosado en conversación */}
            <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
              <p>
                Por ley, <strong className="text-emerald-800">ASFI prohíbe las alzas unilaterales en créditos vigentes (DS 5776 / Ley 393)</strong>. Como máximo regulatoriamente te podían subir hasta{' '}
                <strong className="text-slate-900">
                  ~{maxRegulatoryIncreaseBs.toLocaleString('es-BO')} Bs.
                </strong>{' '}
                (llegando a{' '}
                <strong className="text-slate-900">
                  ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
                </strong>
                ), sumando todo lo posible:
              </p>
              <ul className="space-y-1 pl-1 text-xs text-slate-700">
                <li>
                  • <strong className="text-slate-900">TRe (BCB / Ley 393):</strong> hasta{' '}
                  <strong className="text-slate-900">
                    ~{treMaxBs.toLocaleString('es-BO')} Bs.
                  </strong>{' '}
                  si es tasa variable.
                </li>
                <li>
                  • <strong className="text-slate-900">Seguro de desgravamen o cesantía:</strong> aprox.{' '}
                  <strong className="text-slate-900">
                    ~{insuranceEstBs.toLocaleString('es-BO')} Bs.
                  </strong>
                </li>
                <li>
                  • <strong className="text-slate-900">Seguros de accidentes (no obligatorios):</strong> aprox.{' '}
                  <strong className="text-slate-900">
                    ~{accidentInsuranceEstBs.toLocaleString('es-BO')} Bs.
                  </strong>{' '}
                  (puedes darlos de baja).
                </li>
              </ul>
              <p>
                Si tu cuota subió por encima de ese tope o incluye <strong className="text-slate-900">diferimientos o ajustes sin respaldo</strong>, puede proceder un <strong className="text-slate-900">Punto de Reclamo (PR)</strong> ante el banco y ASFI.
              </p>
            </div>
          </div>

          {/* 2. Propuesta con montos grandes arriba, puntos claros (incl. cambio de banco) y montos proyectados al final */}
          <div className="rounded-2xl bg-slate-900 p-4 text-white">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Asesoría personalizada con tus datos reales
            </p>

            {/* Montos grandes: diferencia mensual y ahorro anual en Bs. */}
            <div className="mt-2.5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-800/50 p-3">
              <div>
                <p className="text-[11px] font-medium text-slate-300">
                  Diferencia mensual aprox.
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-emerald-400 sm:text-2xl">
                  ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs.
                  <span className="text-xs font-semibold text-slate-400">/mes</span>
                </p>
              </div>
              <div className="border-l border-slate-700 pl-3">
                <p className="text-[11px] font-medium text-slate-300">
                  Ahorro proyectado anual
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                  {result.estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')} Bs.
                  <span className="text-xs font-semibold text-slate-400">/año</span>
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs font-semibold text-slate-300">
              ¿Qué ganas con la asesoría?
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-200">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Asesoría de expertos en cuota y tasa de interés:</strong>{' '}
                  Claridad total para saber si pagas de más y cómo reducir tu cuota.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Posibles bancos donde migrar:</strong>{' '}
                  Identificamos mejores entidades para comprar tu deuda con menor cuota.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Verificación de seguro:</strong>{' '}
                  Confirmas qué te cubre realmente y evitas cobros innecesarios.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  <strong className="text-white">Gestión con ASFI y bancos:</strong>{' '}
                  Ruta lista para reclamar o reprogramar sin perder tiempo.
                </span>
              </li>
            </ul>

            {/* Montos proyectados al final */}
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Montos proyectados (Actual vs. Con asesoría)
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[11px] text-slate-400">Mensual</p>
                  <p className="font-bold text-slate-300 line-through">
                    {totalWithIncrease.toLocaleString('es-BO')} Bs.
                  </p>
                  <p className="text-base font-extrabold text-emerald-400">
                    ~{newInstallment.toLocaleString('es-BO')} Bs./mes
                  </p>
                </div>
                <div className="border-l border-slate-800 pl-3">
                  <p className="text-[11px] text-slate-400">Anual</p>
                  <p className="font-bold text-slate-300 line-through">
                    {currentAnnualBs.toLocaleString('es-BO')} Bs.
                  </p>
                  <p className="text-base font-extrabold text-emerald-400">
                    ~{newAnnualBs.toLocaleString('es-BO')} Bs./año
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => lastInput && onStartExpressChat(lastInput, result)}
              className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-md transition hover:bg-emerald-400"
            >
              <span>Solicitar · Bs. 45</span>
              <span className="text-xs font-bold text-slate-800 line-through">
                Bs. 90
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="mt-2 text-center text-[11px] text-slate-400">
              Precio de lanzamiento · Garantía 100%: si no hay mejora, te devolvemos tus Bs. 45.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
