'use client';

import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Loader2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { BOLIVIA_BANKS } from '@/data/knowledgeBase';
import type { ClientProposalReport } from '@/lib/kb/core/types';

interface ProposalBuilderProps {
  defaultInstallmentBs?: number;
  defaultBankName?: string;
}

export default function ProposalBuilder({
  defaultInstallmentBs = 3000,
  defaultBankName = 'Banco Nacional de Bolivia (BNB)',
}: ProposalBuilderProps) {
  const [bankName, setBankName] = useState(defaultBankName);
  const [creditType, setCreditType] = useState<
    'vivienda' | 'vivienda_social' | 'consumo' | 'pyme' | 'vehiculo'
  >('vivienda');
  const [currency, setCurrency] = useState<'BOB' | 'USD'>('BOB');
  const [currentInstallmentBs, setCurrentInstallmentBs] = useState(String(defaultInstallmentBs));
  const [currentRatePct, setCurrentRatePct] = useState('9.5');
  const [insuranceMonthlyBs, setInsuranceMonthlyBs] = useState('');
  const [symptom, setSymptom] = useState('cuota_subio');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ClientProposalReport | null>(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setCopiedWhatsApp(false);

    try {
      const res = await fetch('/api/analisis/propuesta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankName,
          creditType,
          currency,
          currentInstallmentBs: Number(currentInstallmentBs) || 3000,
          currentRatePct: currentRatePct ? Number(currentRatePct) : undefined,
          insuranceMonthlyBs: insuranceMonthlyBs ? Number(insuranceMonthlyBs) : undefined,
          symptom,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.proposal) {
        throw new Error(data.error || 'No se pudo generar la propuesta');
      }
      setReport(data.proposal as ClientProposalReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar propuesta');
    } finally {
      setLoading(false);
    }
  }

  function handleCopyWhatsApp() {
    if (!report) return;
    navigator.clipboard?.writeText(report.whatsappReadyMessage);
    setCopiedWhatsApp(true);
    setTimeout(() => setCopiedWhatsApp(false), 2500);
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Centros de Conocimiento (6 Mini-Apps + Gemini API)
          </span>
          <h2 className="mt-2 text-lg font-extrabold text-slate-900 sm:text-xl">
            Propuesta Integral: Qué hacer con tu crédito y cómo mejorar frente a otros bancos
          </h2>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Cruza en tiempo real tarifarios de bancos en Bolivia, ASFI, Ley 393, BCB/TRe, APS y noticias recientes.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleGenerate}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Banco Actual</label>
          <select
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          >
            {BOLIVIA_BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Crédito</label>
          <select
            value={creditType}
            onChange={(e) =>
              setCreditType(
                e.target.value as 'vivienda' | 'vivienda_social' | 'consumo' | 'pyme' | 'vehiculo'
              )
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          >
            <option value="vivienda">Vivienda</option>
            <option value="vivienda_social">Vivienda Interés Social</option>
            <option value="pyme">PyME / Productivo</option>
            <option value="consumo">Consumo</option>
            <option value="vehiculo">Vehicular</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Cuota Actual (Bs.)</label>
          <input
            type="number"
            min={100}
            value={currentInstallmentBs}
            onChange={(e) => setCurrentInstallmentBs(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Tasa Actual (% anual)</label>
          <input
            type="number"
            step="0.1"
            value={currentRatePct}
            onChange={(e) => setCurrentRatePct(e.target.value)}
            placeholder="Ej. 9.5"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Moneda</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as 'BOB' | 'USD')}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          >
            <option value="BOB">Bolivianos (BOB)</option>
            <option value="USD">Dólares (USD)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Seguro Mensual (Bs. opc.)
          </label>
          <input
            type="number"
            value={insuranceMonthlyBs}
            onChange={(e) => setInsuranceMonthlyBs(e.target.value)}
            placeholder="Ej. 240"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Situación Principal</label>
          <select
            value={symptom}
            onChange={(e) => setSymptom(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
          >
            <option value="cuota_subio">Subió mi cuota / TRe</option>
            <option value="seguro_caro">Seguro desgravamen elevado</option>
            <option value="compra_deuda">Quiero bajar tasa en otro banco</option>
            <option value="reprogramacion">Necesito reprogramar plazo</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analizando con Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <span>Generar Propuesta</span>
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {report && (
        <div className="mt-6 space-y-5">
          {/* Estrategia Recomendada */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                Estrategia Recomendada
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 shadow-2xs">
                {report.usedGemini ? `Gemini (${report.model})` : 'Motor Determinístico'} ·{' '}
                {report.latencyMs}ms
              </span>
            </div>
            <h3 className="mt-1 text-base font-extrabold text-slate-900 sm:text-lg">
              {report.recommendedStrategy.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {report.recommendedStrategy.executiveSummary}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold">
              <span className="rounded-lg bg-white px-3 py-1.5 text-emerald-800">
                Ahorro mensual est.: Bs.{' '}
                {report.caseSummary.estimatedTotalMonthlySavingsBs.toLocaleString('es-BO')}
              </span>
              <span className="rounded-lg bg-white px-3 py-1.5 text-emerald-800">
                Ahorro anual est.: Bs.{' '}
                {report.caseSummary.estimatedTotalAnnualSavingsBs.toLocaleString('es-BO')}
              </span>
            </div>
          </div>

          {/* Comparativa con otros bancos */}
          {report.bankComparisons.length > 0 && (
            <div className="rounded-2xl border border-slate-200 p-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Building2 className="h-4 w-4 text-emerald-600" />
                Cómo mejorar según otros bancos (Compra de Deuda / Subrogación)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Banco Alternativo</th>
                      <th className="py-2 pr-3">Tasa Ref.</th>
                      <th className="py-2 pr-3">Nueva Cuota Est.</th>
                      <th className="py-2 pr-3">Ahorro/Mes</th>
                      <th className="py-2">Condición clave</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.bankComparisons.map((b) => (
                      <tr key={b.bankName}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">{b.bankName}</td>
                        <td className="py-2.5 pr-3">{b.estimatedRatePct.toFixed(1)}%</td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-800">
                          Bs. {b.estimatedNewInstallmentBs.toLocaleString('es-BO')}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-emerald-700">
                          Bs. {b.estimatedMonthlySavingsBs.toLocaleString('es-BO')}
                        </td>
                        <td className="py-2.5 text-slate-600">
                          {b.absorbsNotaryCosts ? 'Absorbe gastos notariales · ' : ''}
                          {b.notes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Diagnóstico, Qué Necesita y Qué Faltaría Cambiar */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 p-4">
              <h4 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase text-slate-800">
                <FileText className="h-4 w-4 text-amber-600" />
                Diagnóstico Actual
              </h4>
              <ul className="space-y-2 text-xs text-slate-700">
                {report.currentDiagnosis.map((item, i) => (
                  <li key={i} className="leading-relaxed">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <h4 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Qué Necesitas Reunir
              </h4>
              <ul className="space-y-2 text-xs text-slate-700">
                {report.whatClientNeeds.map((item, i) => (
                  <li key={i} className="leading-relaxed">
                    ✓ {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <h4 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase text-slate-800">
                <Wrench className="h-4 w-4 text-indigo-600" />
                Qué Faltaría Cambiar
              </h4>
              <ul className="space-y-2 text-xs text-slate-700">
                {report.whatNeedsToChange.map((item, i) => (
                  <li key={i} className="leading-relaxed">
                    {i + 1}. {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Mensaje WhatsApp y Argumento PRM */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase text-slate-800">
                  Resumen Listo para WhatsApp
                </h4>
                <button
                  type="button"
                  onClick={handleCopyWhatsApp}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  {copiedWhatsApp ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                {report.whatsappReadyMessage}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="mb-2 text-xs font-extrabold uppercase text-slate-800">
                Borrador Base para Punto de Reclamo (PRM / ASFI)
              </h4>
              <p className="text-xs leading-relaxed text-slate-700">{report.prmDraftArgument}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
