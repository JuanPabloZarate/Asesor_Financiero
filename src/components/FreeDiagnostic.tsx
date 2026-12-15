'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calculator,
  ArrowRight,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { FINANCIAL_NEWS_BOLIVIA } from '@/data/knowledgeBase';
import type { DiagnosticInput, DiagnosticResult } from '@/types';

interface FreeDiagnosticProps {
  onStartExpressChat?: (input: DiagnosticInput, result: DiagnosticResult) => void;
}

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
  void onStartExpressChat;
  const router = useRouter();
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

    let finalResult: DiagnosticResult | null = null;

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
          finalResult = data.diagnostic as DiagnosticResult;
        }
      }
    } catch {
      // Fallback to local calculation if API is unreachable
    }

    if (!finalResult) {
      finalResult = localFallbackDiagnostic(payload);
    }

    try {
      sessionStorage.setItem(
        'credito_asesor_analisis',
        JSON.stringify({ input: payload, result: finalResult })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }

    setResult(finalResult);
    setLoading(false);
  };

  const handleModeSwitch = (mode: 'bs' | 'pct') => {
    setIncreaseMode(mode);
    if (mode === 'bs' && Number(increaseValue) < 50) {
      setIncreaseValue('300');
    } else if (mode === 'pct' && Number(increaseValue) > 50) {
      setIncreaseValue('10');
    }
  };

  const handleGoToAnalysis = () => {
    const payload = lastInput ?? {
      currentInstallmentBs: Number(currentInstallmentBs) || 2500,
      increaseAmountBs: 0,
    };
    router.push(
      '/analisis?cuota=' +
        payload.currentInstallmentBs +
        '&aumento=' +
        (payload.increaseAmountBs ?? 0)
    );
  };

  const installmentSliderVal = Math.min(
    15000,
    Math.max(500, Number(currentInstallmentBs) || 500)
  );
  const increaseSliderMin = increaseMode === 'bs' ? 50 : 1;
  const increaseSliderMax = increaseMode === 'bs' ? 3000 : 50;
  const increaseSliderStep = increaseMode === 'bs' ? 50 : 1;
  const increaseSliderVal = Math.min(
    increaseSliderMax,
    Math.max(increaseSliderMin, Number(increaseValue) || increaseSliderMin)
  );

  const currentInstallment = lastInput?.currentInstallmentBs || 2500;
  const increaseAmount = lastInput?.increaseAmountBs ?? 0;
  const totalWithIncrease = currentInstallment + increaseAmount;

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
              ¿Subió tu cuota? · Gratis al instante
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              Verifica el cambio y descubre cómo solucionarlo
            </h2>
          </div>
        </div>
      </div>

      {!result ? (
        <form onSubmit={handleCalculate} className="space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="cuota-actual"
                className="block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                1. ¿Cuál era tu cuota anterior? (Bs.)
              </label>
            </div>
            <div className="space-y-2.5">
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
              <div className="px-0.5">
                <input
                  type="range"
                  aria-label="Deslizador de cuota anterior en Bs."
                  min={500}
                  max={15000}
                  step={100}
                  value={installmentSliderVal}
                  onChange={(e) => setCurrentInstallmentBs(e.target.value)}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600"
                />
                <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                  <span>500 Bs.</span>
                  <span>15.000 Bs.</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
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
            <div className="space-y-2.5">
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
              <div className="px-0.5">
                <input
                  type="range"
                  aria-label={
                    increaseMode === 'bs'
                      ? 'Deslizador de aumento en Bs.'
                      : 'Deslizador de aumento en porcentaje'
                  }
                  min={increaseSliderMin}
                  max={increaseSliderMax}
                  step={increaseSliderStep}
                  value={increaseSliderVal}
                  onChange={(e) => setIncreaseValue(e.target.value)}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600"
                />
                <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                  <span>{increaseMode === 'bs' ? '50 Bs.' : '1%'}</span>
                  <span>{increaseMode === 'bs' ? '3.000 Bs.' : '50%'}</span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-70"
          >
            <Sparkles className="h-5 w-5" />
            {loading
              ? 'Analizando el cambio en tu cuota...'
              : 'Verificar si el aumento es correcto'}
          </button>

          <p className="text-center text-[11px] text-slate-500">
            Montos aproximados · Válido para cualquier crédito · Sin registro previo
          </p>
        </form>
      ) : (
        <div className="animate-fade-slide-up space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
              {result.viabilityLabel}
            </span>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Recalcular
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-base font-extrabold leading-snug text-slate-900 sm:text-lg">
              Tu cuota subió a{' '}
              <span className="text-slate-950 underline decoration-emerald-500/60 decoration-2 underline-offset-4">
                {totalWithIncrease.toLocaleString('es-BO')} Bs.
              </span>{' '}
              y es observable
            </h3>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-3 text-center">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Cuota actual
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-slate-900 sm:text-base">
                  {totalWithIncrease.toLocaleString('es-BO')} Bs.
                </p>
                <p className="text-[10px] text-slate-400">
                  Antes: {currentInstallment.toLocaleString('es-BO')} Bs.
                </p>
              </div>
              <div className="border-x border-slate-100 px-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                  Máximo regulatorio
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-emerald-700 sm:text-base">
                  ~{maxRegulatoryTotalBs.toLocaleString('es-BO')} Bs.
                </p>
                <p className="text-[10px] text-slate-400">Tope estimado</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                  Ahorro mensual est.
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-emerald-600 sm:text-base">
                  ~{result.estimatedMonthlySavingsMaxBs.toLocaleString('es-BO')} Bs.
                </p>
                <p className="text-[10px] text-slate-400">
                  ~{result.estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')} Bs./año
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {result.hookSummary}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoToAnalysis}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-base font-extrabold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            <span>Analizar mi cuota de Crédito</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
