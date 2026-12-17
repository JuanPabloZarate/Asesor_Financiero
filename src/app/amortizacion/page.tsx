'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Award,
  Calculator,
  CheckCircle2,
  GraduationCap,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import HeroAmbientBg from '@/components/HeroAmbientBg';
import AmortizationCalculator from '@/components/AmortizationCalculator';
import {
  CaseAdvisoryModal,
  FreeClassModal,
  SpecializedClassQrModal,
  type FunnelPrefillData,
} from '@/components/AmortizationFunnelModals';
import {
  AMORTIZATION_WARNINGS,
  CASE_ADVISORY_OFFER,
  FREE_CLASS_OFFER,
  SPECIALIZED_CLASS_OFFER,
} from '@/data/amortizationFunnel';
import type { AmortizationSummaryPayload } from '@/lib/amortization';

export default function AmortizacionPage() {
  const calculatorRef = useRef<HTMLDivElement | null>(null);

  const [calculatorSummary, setCalculatorSummary] =
    useState<AmortizationSummaryPayload | null>(null);
  const [funnelPrefill, setFunnelPrefill] = useState<FunnelPrefillData | null>(
    null
  );

  const [freeClassOpen, setFreeClassOpen] = useState(false);
  const [specializedClassOpen, setSpecializedClassOpen] = useState(false);
  const [caseAdvisoryOpen, setCaseAdvisoryOpen] = useState(false);

  const scrollToCalculator = () => {
    if (calculatorRef.current) {
      calculatorRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      const firstInput = calculatorRef.current.querySelector<HTMLInputElement>(
        'input, select'
      );
      if (firstInput) {
        setTimeout(() => firstInput.focus({ preventScroll: true }), 350);
      }
    }
  };

  const handleEnrollFreeClass = (summary: AmortizationSummaryPayload) => {
    setCalculatorSummary(summary);
    setFreeClassOpen(true);
  };

  const handleRequestAdvisory = (summary: AmortizationSummaryPayload) => {
    setCalculatorSummary(summary);
    setCaseAdvisoryOpen(true);
  };

  const handleOpenSpecializedFromFree = (prefill?: FunnelPrefillData) => {
    if (prefill) {
      setFunnelPrefill(prefill);
    }
    setFreeClassOpen(false);
    setSpecializedClassOpen(true);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-slate-50 text-slate-900">
      {/* Unified Brand Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5">
            <img
              src="/brand/logo-ab-dark.svg"
              alt="Logo Asesor Bancario"
              className="h-8 w-8 rounded-xl shadow-sm sm:h-9 sm:w-9"
            />
            <span className="text-[15px] font-extrabold tracking-tight text-slate-900 sm:text-base">
              Asesor Bancario
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-xl px-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Inicio
            </Link>
            <Link
              href="/informacion"
              className="inline-flex min-h-[44px] items-center rounded-xl px-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Cómo funciona
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section + Live Amortization Calculator */}
      <main className="relative overflow-hidden bg-slate-950 pb-16 pt-6 text-white sm:pb-24 sm:pt-12 lg:pb-28 lg:pt-14">
        <HeroAmbientBg />
        <div className="relative mx-auto grid max-w-6xl items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5 lg:pt-6">
            <div className="mb-3.5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300 sm:mb-4 sm:px-3.5 sm:py-1.5 sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400 sm:h-4 sm:w-4" />
              <span>Ruta Completa de Amortización · Bolivia</span>
            </div>

            <h1 className="text-[28px] font-extrabold leading-[1.16] tracking-tight text-white sm:text-4xl lg:text-[42px]">
              Si vas a amortizar tu crédito,{' '}
              <span className="text-emerald-400">debes saber esto</span>
            </h1>

            <p className="mt-3.5 text-[15px] leading-relaxed text-slate-300 sm:mt-4 sm:text-lg">
              Realiza tu amortización de cuota en línea, inscríbete en la clase
              gratuita de hoy, realiza tu asesoría personalizada y amortiza todo
              sin regalarle intereses ni comisiones innecesarias al banco.
            </p>

            {/* Quick 4-step overview badges */}
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <button
                type="button"
                onClick={scrollToCalculator}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-extrabold text-emerald-300">
                    1
                  </span>
                  <span className="text-sm font-semibold text-slate-100">
                    Simula tu amortización en línea
                  </span>
                </div>
                <ArrowDown className="h-4 w-4 text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={() => setFreeClassOpen(true)}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-extrabold text-emerald-300">
                    2
                  </span>
                  <span className="text-sm font-semibold text-slate-100">
                    Inscríbete a la clase gratuita de hoy
                  </span>
                </div>
                <ArrowRight className="h-4 w-4 text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={() => setSpecializedClassOpen(true)}
                className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-left transition hover:border-amber-400/60 hover:bg-amber-500/15"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/20 text-xs font-extrabold text-amber-300">
                    3
                  </span>
                  <div>
                    <span className="block text-sm font-semibold text-white">
                      Clase Especializada (2 horas · 129 Bs)
                    </span>
                    <span className="block text-[11px] text-amber-300">
                      Primeros 20 cupos · Incluye asesoría completa
                    </span>
                  </div>
                </div>
                <QrCode className="h-4 w-4 shrink-0 text-amber-300" />
              </button>

              <button
                type="button"
                onClick={() => setCaseAdvisoryOpen(true)}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-extrabold text-emerald-300">
                    4
                  </span>
                  <span className="text-sm font-semibold text-slate-100">
                    Asesoría personalizada 1 a 1 para tu caso
                  </span>
                </div>
                <ArrowRight className="h-4 w-4 text-emerald-400" />
              </button>
            </div>
          </div>

          <div ref={calculatorRef} className="lg:col-span-7">
            <AmortizationCalculator
              onEnrollFreeClass={handleEnrollFreeClass}
              onRequestAdvisory={handleRequestAdvisory}
            />
          </div>
        </div>
      </main>

      {/* Step-by-Step 4-Stage Funnel Section */}
      <section className="border-b border-slate-200 bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              Tu ruta paso a paso
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              De la simulación en línea a amortizar todo con respaldo técnico
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              Elige el paso en el que te encuentras hoy. Puedes empezar gratis
              con la calculadora y la clase de hoy, o asegurar tu cupo en el
              taller completo con asesoría incluida.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* Step 1: Online Calculator */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-slate-50/70 p-6 shadow-sm transition hover:border-emerald-300">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
                    Paso 1 · En línea
                  </span>
                  <Calculator className="h-5 w-5 text-emerald-600" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-slate-900">
                  Simula tu amortización en línea
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Compara al instante cuánto ahorras en cuota mensual o en
                  meses de plazo antes de ir al banco. Ajusta tu saldo, tasa,
                  plazo restante y monto extra en Bolivianos o Dólares.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Comparativa exacta: reducir cuota vs. reducir plazo</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Cálculo inmediato de intereses totales ahorrados</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={scrollToCalculator}
                className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
              >
                <Calculator className="h-4 w-4 text-emerald-600" />
                Ir al simulador arriba
              </button>
            </div>

            {/* Step 2: Free Class Today */}
            <div className="flex flex-col justify-between rounded-3xl border border-emerald-200 bg-emerald-50/40 p-6 shadow-sm transition hover:border-emerald-400">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                    Paso 2 · {FREE_CLASS_OFFER.badge}
                  </span>
                  <GraduationCap className="h-5 w-5 text-emerald-700" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-slate-900">
                  {FREE_CLASS_OFFER.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {FREE_CLASS_OFFER.subtitle}
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  {FREE_CLASS_OFFER.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setFreeClassOpen(true)}
                className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                {FREE_CLASS_OFFER.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Step 3: Specialized Class 2h · 129 Bs */}
            <div className="relative flex flex-col justify-between rounded-3xl border-2 border-amber-400 bg-slate-950 p-6 text-white shadow-lg">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950">
                    Paso 3 · {SPECIALIZED_CLASS_OFFER.promo}
                  </span>
                  <Award className="h-5 w-5 text-amber-300" />
                </div>

                <h3 className="mt-4 text-xl font-extrabold text-white">
                  {SPECIALIZED_CLASS_OFFER.title}
                </h3>

                <div className="mt-3 flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-extrabold text-amber-300">
                    {SPECIALIZED_CLASS_OFFER.price_bs} Bs.
                  </span>
                  <span className="text-sm text-slate-400 line-through">
                    {SPECIALIZED_CLASS_OFFER.original_price_bs} Bs.
                  </span>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                    {SPECIALIZED_CLASS_OFFER.duration}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  {SPECIALIZED_CLASS_OFFER.subtitle}
                </p>

                <ul className="mt-4 space-y-2 text-sm text-slate-200">
                  {SPECIALIZED_CLASS_OFFER.includes.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setSpecializedClassOpen(true)}
                className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300"
              >
                <QrCode className="h-4 w-4" />
                {SPECIALIZED_CLASS_OFFER.ctaLabel}
              </button>
            </div>

            {/* Step 4: 1-on-1 Case Advisory */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                    Paso 4 · {CASE_ADVISORY_OFFER.badge}
                  </span>
                  <UserCheck className="h-5 w-5 text-emerald-600" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-slate-900">
                  {CASE_ADVISORY_OFFER.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {CASE_ADVISORY_OFFER.subtitle}
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  {CASE_ADVISORY_OFFER.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setCaseAdvisoryOpen(true)}
                className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
              >
                {CASE_ADVISORY_OFFER.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Educational Section Reinforcing the Hook */}
      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              Advertencia técnica antes de abonar
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {AMORTIZATION_WARNINGS.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              {AMORTIZATION_WARNINGS.subtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {AMORTIZATION_WARNINGS.items.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h3 className="text-base font-extrabold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </article>
            ))}
          </div>

          {/* Bottom Conversion Strip */}
          <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-emerald-950 p-6 text-white sm:flex-row sm:p-8">
            <div className="max-w-xl text-center sm:text-left">
              <h3 className="text-lg font-extrabold sm:text-xl">
                ¿Listo para amortizar tu crédito sin perder dinero?
              </h3>
              <p className="mt-1 text-sm text-emerald-100/90">
                Empieza hoy en la clase gratuita o reserva tu cupo en la clase
                especializada de 2 horas por 129 Bs (incluye asesoría completa).
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => setFreeClassOpen(true)}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Clase gratuita de hoy
              </button>
              <button
                type="button"
                onClick={() => setSpecializedClassOpen(true)}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-amber-400/60 bg-amber-400/15 px-5 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-400/25"
              >
                Clase 2h · 129 Bs
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Footer matching src/app/page.tsx */}
      <footer className="border-t border-slate-200 bg-white pb-20 pt-6 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:gap-4 sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} Asesor Bancario · Asesoría Financiera
            Independiente.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center font-semibold text-slate-700 hover:underline"
            >
              Inicio
            </Link>
            <Link
              href="/informacion"
              className="inline-flex min-h-[40px] items-center font-semibold text-slate-700 hover:underline"
            >
              Cómo funciona
            </Link>
          </div>
        </div>
      </footer>

      {/* Funnel Modals */}
      <FreeClassModal
        isOpen={freeClassOpen}
        onClose={() => setFreeClassOpen(false)}
        calculatorSummary={calculatorSummary}
        onOpenSpecializedClass={handleOpenSpecializedFromFree}
      />

      <SpecializedClassQrModal
        isOpen={specializedClassOpen}
        onClose={() => setSpecializedClassOpen(false)}
        calculatorSummary={calculatorSummary}
        prefill={funnelPrefill}
      />

      <CaseAdvisoryModal
        isOpen={caseAdvisoryOpen}
        onClose={() => setCaseAdvisoryOpen(false)}
        calculatorSummary={calculatorSummary}
        prefill={funnelPrefill}
      />
    </div>
  );
}
