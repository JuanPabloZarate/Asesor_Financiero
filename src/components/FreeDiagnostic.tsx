'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calculator,
  Sparkles,
} from 'lucide-react';
import { calculateFreeDiagnostic } from '@/lib/diagnostic';
import type { DiagnosticInput } from '@/types';

interface FreeDiagnosticProps {
  onStartExpressChat?: (input: DiagnosticInput, result: ReturnType<typeof calculateFreeDiagnostic>) => void;
}

export default function FreeDiagnostic({
  onStartExpressChat,
}: FreeDiagnosticProps) {
  void onStartExpressChat;
  const router = useRouter();
  const [currentInstallmentBs, setCurrentInstallmentBs] = useState<string>('3000');
  const [increaseMode, setIncreaseMode] = useState<'bs' | 'pct'>('bs');
  const [increaseValue, setIncreaseValue] = useState<string>('300');
  const [loading, setLoading] = useState<boolean>(false);

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    const installmentNum = Number(currentInstallmentBs) || 3000;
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
    const finalResult = calculateFreeDiagnostic(payload);

    try {
      sessionStorage.setItem(
        'credito_asesor_analisis',
        JSON.stringify({ input: payload, result: finalResult })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }

    router.push(
      '/analisis?cuota=' +
        payload.currentInstallmentBs +
        '&aumento=' +
        (payload.increaseAmountBs ?? 0)
    );
  };

  const handleModeSwitch = (mode: 'bs' | 'pct') => {
    setIncreaseMode(mode);
    if (mode === 'bs' && Number(increaseValue) < 50) {
      setIncreaseValue('300');
    } else if (mode === 'pct' && Number(increaseValue) > 50) {
      setIncreaseValue('10');
    }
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

  return (
    <div
      id="diagnostico-gratis"
      className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-7"
    >
      <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-slate-100 pb-3 sm:mb-5 sm:pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm sm:h-11 sm:w-11">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
              ¿Subió tu cuota?
            </span>
            <h2 className="text-base font-extrabold leading-snug text-slate-900 sm:text-xl">
              Verifica el cambio y descubre cómo solucionarlo
            </h2>
          </div>
        </div>
      </div>

      <form onSubmit={handleCalculate} className="space-y-3.5 sm:space-y-5">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 sm:mb-2">
            <label
              htmlFor="cuota-actual"
              className="block text-xs font-bold uppercase tracking-wide text-slate-600"
            >
              1. ¿Cuál era tu cuota anterior? (Bs.)
            </label>
          </div>
          <div className="space-y-2 sm:space-y-2.5">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                Bs.
              </span>
              <input
                id="cuota-actual"
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                enterKeyHint="next"
                min={100}
                max={200000}
                required
                value={currentInstallmentBs}
                onChange={(e) => setCurrentInstallmentBs(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-11 pr-3.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none sm:py-3"
                placeholder="Ej. 3000 (aprox.)"
              />
            </div>
            <div className="px-0.5">
              <input
                type="range"
                aria-label="Deslizador de cuota anterior en Bs."
                min={500}
                max={15000}
                step={500}
                value={installmentSliderVal}
                onChange={(e) => setCurrentInstallmentBs(e.target.value)}
                className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600 sm:h-2"
              />
              <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                <span>500 Bs.</span>
                <span>15.000 Bs.</span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 sm:mb-2">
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
                className={`min-h-[34px] rounded-md px-3 py-1 transition sm:min-h-[30px] sm:px-2.5 ${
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
                className={`min-h-[34px] rounded-md px-3 py-1 transition sm:min-h-[30px] sm:px-2.5 ${
                  increaseMode === 'pct'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                En %
              </button>
            </div>
          </div>
          <div className="space-y-2 sm:space-y-2.5">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                {increaseMode === 'bs' ? '+Bs.' : '+%'}
              </span>
              <input
                id="aumento-cuota"
                type="number"
                inputMode={increaseMode === 'pct' ? 'decimal' : 'numeric'}
                autoComplete="off"
                enterKeyHint="go"
                min={0}
                max={increaseMode === 'bs' ? 50000 : 200}
                step={increaseMode === 'pct' ? '0.5' : '1'}
                required
                value={increaseValue}
                onChange={(e) => setIncreaseValue(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-12 pr-3.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none sm:py-3"
                placeholder={
                  increaseMode === 'bs' ? 'Ej. 300 (aprox.)' : 'Ej. 10 (aprox.)'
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
                className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600 sm:h-2"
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
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-70 sm:px-6 sm:py-3.5"
        >
          <Sparkles className="h-5 w-5 shrink-0" />
          <span>
            {loading
              ? 'Abriendo tu análisis...'
              : 'Verificar si el aumento es correcto'}
          </span>
        </button>

        <p className="text-center text-[11px] text-slate-500">
          Montos aproximados · Válido para cualquier crédito · Sin registro previo
        </p>
      </form>
    </div>
  );
}
