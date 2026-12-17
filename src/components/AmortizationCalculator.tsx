'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  CalendarClock,
  Calculator,
  CheckCircle2,
  GraduationCap,
  MessageSquareHeart,
  TrendingDown,
} from 'lucide-react';
import {
  type AmortizationCurrency,
  type AmortizationStrategy,
  type AmortizationSummaryPayload,
  buildAmortizationSummaryPayload,
  calculateAmortization,
  formatCurrencyAmount,
} from '@/lib/amortization';

export interface AmortizationCalculatorProps {
  onEnrollFreeClass?: (summary: AmortizationSummaryPayload) => void;
  onRequestAdvisory?: (summary: AmortizationSummaryPayload) => void;
}

const QUICK_EXTRA_BOB = [5000, 10000, 20000, 50000];
const QUICK_EXTRA_USD = [1000, 2500, 5000, 10000];

export default function AmortizationCalculator({
  onEnrollFreeClass,
  onRequestAdvisory,
}: AmortizationCalculatorProps) {
  const [currency, setCurrency] = useState<AmortizationCurrency>('BOB');
  const [currentBalanceStr, setCurrentBalanceStr] = useState<string>('150000');
  const [annualRateStr, setAnnualRateStr] = useState<string>('6.5');
  const [remainingMonthsStr, setRemainingMonthsStr] = useState<string>('120');
  const [extraPaymentStr, setExtraPaymentStr] = useState<string>('20000');
  const [strategy, setStrategy] = useState<AmortizationStrategy>('reducir_plazo');

  const handleCurrencyChange = (nextCurrency: AmortizationCurrency) => {
    if (nextCurrency === currency) return;
    setCurrency(nextCurrency);
    if (nextCurrency === 'USD') {
      setCurrentBalanceStr('25000');
      setExtraPaymentStr('3000');
    } else {
      setCurrentBalanceStr('150000');
      setExtraPaymentStr('20000');
    }
  };

  const result = useMemo(() => {
    return calculateAmortization({
      currentBalance: Number(currentBalanceStr) || 0,
      annualRatePercent: Number(annualRateStr) || 0,
      remainingMonths: Number(remainingMonthsStr) || 1,
      extraPayment: Number(extraPaymentStr) || 0,
      currency,
    });
  }, [currentBalanceStr, annualRateStr, remainingMonthsStr, extraPaymentStr, currency]);

  const summaryPayload = useMemo(
    () => buildAmortizationSummaryPayload(result, strategy),
    [result, strategy]
  );

  const currencySymbol = currency === 'USD' ? '$us' : 'Bs.';
  const quickExtras = currency === 'USD' ? QUICK_EXTRA_USD : QUICK_EXTRA_BOB;
  const yearsEquivalent = (result.input.remainingMonths / 12).toFixed(1).replace('.0', '');

  const formatYearsMonths = (totalMonths: number): string => {
    if (totalMonths <= 0) return '0 meses';
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;
    if (years === 0) return `${months} ${months === 1 ? 'mes' : 'meses'}`;
    if (months === 0) return `${years} ${years === 1 ? 'año' : 'años'}`;
    return `${years}a ${months}m`;
  };

  return (
    <div
      id="calculadora-amortizacion"
      className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-7"
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm sm:h-11 sm:w-11">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Simulador de Amortización en Línea
            </span>
            <h2 className="text-base font-extrabold leading-snug text-slate-900 sm:text-xl">
              Calcula cuánto ahorras antes de abonar al banco
            </h2>
          </div>
        </div>

        {/* Moneda BOB / USD */}
        <div
          role="group"
          aria-label="Moneda del crédito"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold"
        >
          <button
            type="button"
            onClick={() => handleCurrencyChange('BOB')}
            className={`min-h-[36px] rounded-lg px-3 py-1 transition ${
              currency === 'BOB'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Bs. (BOB)
          </button>
          <button
            type="button"
            onClick={() => handleCurrencyChange('USD')}
            className={`min-h-[36px] rounded-lg px-3 py-1 transition ${
              currency === 'USD'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            $us (USD)
          </button>
        </div>
      </div>

      {/* Inputs grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
        <div>
          <label
            htmlFor="amort-saldo-actual"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            1. Saldo actual de tu deuda
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
              {currencySymbol}
            </span>
            <input
              id="amort-saldo-actual"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              value={currentBalanceStr}
              onChange={(e) => setCurrentBalanceStr(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-12 pr-3.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              placeholder={currency === 'USD' ? '25000' : '150000'}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="amort-tasa-anual"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            2. Tasa de interés anual (%)
          </label>
          <div className="relative">
            <input
              id="amort-tasa-anual"
              type="number"
              inputMode="decimal"
              min={0}
              max={60}
              step={0.1}
              value={annualRateStr}
              onChange={(e) => setAnnualRateStr(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              placeholder="6.5"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
              %
            </span>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="amort-plazo-meses"
              className="block text-xs font-bold uppercase tracking-wide text-slate-600"
            >
              3. Plazo restante (meses)
            </label>
            <span className="text-[11px] font-semibold text-slate-500">
              ≈ {yearsEquivalent} años
            </span>
          </div>
          <input
            id="amort-plazo-meses"
            type="number"
            inputMode="numeric"
            min={1}
            max={480}
            step={1}
            value={remainingMonthsStr}
            onChange={(e) => setRemainingMonthsStr(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            placeholder="120"
          />
        </div>

        <div>
          <label
            htmlFor="amort-monto-extra"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            4. Monto extra a amortizar
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
              {currencySymbol}
            </span>
            <input
              id="amort-monto-extra"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              value={extraPaymentStr}
              onChange={(e) => setExtraPaymentStr(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-emerald-200 bg-emerald-50/40 py-2.5 pl-12 pr-3.5 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              placeholder={currency === 'USD' ? '3000' : '20000'}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickExtras.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => setExtraPaymentStr(String(amount))}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  Number(extraPaymentStr) === amount
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-300 hover:text-emerald-700'
                }`}
              >
                +{amount.toLocaleString('es-BO')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Baseline strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Cuota mensual actual estimada (sin amortizar)
          </p>
          <p className="text-lg font-extrabold text-slate-900 sm:text-xl">
            {formatCurrencyAmount(result.currentMonthlyInstallment, currency, 0)}
            <span className="ml-1.5 text-xs font-semibold text-slate-500">/ mes</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Nuevo saldo capital
          </p>
          <p className="text-sm font-extrabold text-emerald-700 sm:text-base">
            {formatCurrencyAmount(result.newBalance, currency, 0)}
          </p>
        </div>
      </div>

      {/* Strategy Toggle */}
      <div className="mt-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
          Elige tu estrategia de amortización:
        </p>
        <div
          role="tablist"
          aria-label="Estrategia de amortización"
          className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={strategy === 'reducir_cuota'}
            onClick={() => setStrategy('reducir_cuota')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
              strategy === 'reducir_cuota'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowDownRight className="h-4 w-4 shrink-0" />
            <span>Reducir Cuota</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={strategy === 'reducir_plazo'}
            onClick={() => setStrategy('reducir_plazo')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
              strategy === 'reducir_plazo'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>Reducir Plazo</span>
          </button>
        </div>
      </div>

      {/* Comparison Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Card A: Reducir Cuota */}
        <button
          type="button"
          onClick={() => setStrategy('reducir_cuota')}
          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
            strategy === 'reducir_cuota'
              ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-700">
                <TrendingDown className="h-4 w-4 text-emerald-600" />
                Opción A: Reducir Cuota
              </span>
              {strategy === 'reducir_cuota' && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              )}
            </div>
            <p className="mt-2 text-2xl font-black text-slate-900">
              {formatCurrencyAmount(result.newInstallmentReduceCuota, currency, 0)}
              <span className="ml-1 text-xs font-semibold text-slate-500">/ mes</span>
            </p>
            <p className="mt-1 text-xs font-bold text-emerald-700">
              Alivio mensual: {formatCurrencyAmount(result.monthlySavingsReduceCuota, currency, 0)} / mes
            </p>
          </div>
          <div className="mt-3 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
            Intereses ahorrados:{' '}
            <strong className="text-slate-900">
              {formatCurrencyAmount(result.totalInterestSavedReduceCuota, currency, 0)}
            </strong>
          </div>
        </button>

        {/* Card B: Reducir Plazo */}
        <button
          type="button"
          onClick={() => setStrategy('reducir_plazo')}
          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
            strategy === 'reducir_plazo'
              ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-700">
                <CalendarClock className="h-4 w-4 text-emerald-600" />
                Opción B: Reducir Plazo
              </span>
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                Mayor ahorro
              </span>
            </div>
            <p className="mt-2 text-2xl font-black text-slate-900">
              {result.newMonthsReducePlazo}{' '}
              <span className="text-sm font-bold text-slate-600">
                meses ({formatYearsMonths(result.newMonthsReducePlazo)})
              </span>
            </p>
            <p className="mt-1 text-xs font-bold text-emerald-700">
              Ahorras {result.monthsSavedReducePlazo}{' '}
              {result.monthsSavedReducePlazo === 1 ? 'mes' : 'meses'} (
              {formatYearsMonths(result.monthsSavedReducePlazo)})
            </p>
          </div>
          <div className="mt-3 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
            Intereses ahorrados:{' '}
            <strong className="text-emerald-700">
              {formatCurrencyAmount(result.totalInterestSavedReducePlazo, currency, 0)}
            </strong>
          </div>
        </button>
      </div>

      {/* Prominent Educational Alert Box */}
      <div
        role="note"
        aria-label={result.warningsTitle}
        className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/85 p-4"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {result.warningsTitle}
            </h3>
            <ul className="mt-2 space-y-2">
              {result.warnings.map((warning) => (
                <li key={warning.id} className="text-xs leading-relaxed text-slate-700">
                  <strong className="font-bold text-slate-900">{warning.title}:</strong>{' '}
                  {warning.description}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* CTA Buttons */}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={() => onEnrollFreeClass?.(summaryPayload)}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] sm:text-base"
        >
          <GraduationCap className="h-5 w-5 shrink-0" />
          <span>Inscribirme a la clase gratuita de hoy</span>
        </button>
        <button
          type="button"
          onClick={() => onRequestAdvisory?.(summaryPayload)}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-900 bg-slate-900 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-slate-800 active:scale-[0.99] sm:text-base"
        >
          <MessageSquareHeart className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>Quiero asesoría para mi caso</span>
        </button>
      </div>
    </div>
  );
}
