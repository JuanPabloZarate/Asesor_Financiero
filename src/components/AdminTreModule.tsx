'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  Copy,
  FileSpreadsheet,
  Plus,
  Save,
  TrendingUp,
} from 'lucide-react';
import type {
  QROrder,
  TreAuditInput,
  TreAuditResult,
  TreCreditType,
  TreCurrency,
  TreEntry,
  TreRateModality,
  TreReviewFrequency,
  TreSemaphore,
} from '@/types';

interface AdminTreModuleProps {
  orders: QROrder[];
}

const SEMAPHORE_STYLES: Record<TreSemaphore, string> = {
  coincide_bcb: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  posible_exceso: 'border-amber-300 bg-amber-50 text-amber-900',
  inconsistente_fija_regulada: 'border-rose-300 bg-rose-50 text-rose-900',
};

export default function AdminTreModule({ orders }: AdminTreModuleProps) {
  const [entries, setEntries] = useState<TreEntry[]>([]);
  const [audits, setAudits] = useState<TreAuditResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'wa' | 'report' | null>(null);

  // Form inputs for TRe Audit
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [currency, setCurrency] = useState<TreCurrency>('BOB');
  const [creditType, setCreditType] = useState<TreCreditType>('vivienda');
  const [rateModality, setRateModality] = useState<TreRateModality>('variable_tre_spread');
  const [referencePeriod, setReferencePeriod] = useState<string>('2024-06');
  const [targetPeriod, setTargetPeriod] = useState<string>('');
  const [initialRateOrSpreadPct, setInitialRateOrSpreadPct] = useState<string>('8.5');
  const [isSpreadOnly, setIsSpreadOnly] = useState<boolean>(false);
  const [reviewFrequency, setReviewFrequency] = useState<TreReviewFrequency>('trimestral');
  const [previousInstallmentBs, setPreviousInstallmentBs] = useState<string>('2400');
  const [currentInstallmentBs, setCurrentInstallmentBs] = useState<string>('2850');

  const [latestAudit, setLatestAudit] = useState<TreAuditResult | null>(null);

  // Manual entry & CSV state
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [newPeriod, setNewPeriod] = useState('2026-12');
  const [newMn, setNewMn] = useState('3.78');
  const [newMe, setNewMe] = useState('3.19');
  const [newUfv, setNewUfv] = useState('3.40');
  const [newSource, setNewSource] = useState('BCB - Publicación oficial');

  const loadTreData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/tre', { cache: 'no-store' });
      if (!res.ok) throw new Error('No se pudo cargar /api/admin/tre');
      const json = await res.json();
      const loadedEntries: TreEntry[] = json.entries || [];
      setEntries(loadedEntries);
      setAudits(json.audits || []);
      if (loadedEntries.length > 0 && !targetPeriod) {
        setTargetPeriod(loadedEntries[loadedEntries.length - 1].period);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando TRe');
    } finally {
      setLoading(false);
    }
  }, [targetPeriod]);

  useEffect(() => {
    loadTreData();
  }, [loadTreData]);

  const handleOrderSelect = (orderId: string) => {
    setSelectedOrderId(orderId);
    const ord = orders.find((o) => o.id === orderId);
    if (ord?.bank_name) {
      setBankName(ord.bank_name);
    }
  };

  const handleRunAudit = async (saveAudit: boolean) => {
    setSubmitting(true);
    setError(null);
    try {
      const selectedOrder = orders.find((o) => o.id === selectedOrderId);
      const input: TreAuditInput = {
        currency,
        creditType,
        rateModality,
        referencePeriod,
        targetPeriod: targetPeriod || undefined,
        initialRateOrSpreadPct: Number(initialRateOrSpreadPct) || 0,
        isSpreadOnly,
        reviewFrequency,
        previousInstallmentBs: Number(previousInstallmentBs) || 0,
        currentInstallmentBs: Number(currentInstallmentBs) || 0,
        bankName: bankName.trim() || undefined,
        orderId: selectedOrder?.id || null,
        customerName: selectedOrder?.customer_name || null,
      };

      const res = await fetch('/api/admin/tre', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_audit', input, saveAudit }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error ejecutando auditoría TRe');

      setLatestAudit(json.audit);
      if (saveAudit && json.audits) {
        setAudits(json.audits);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error en auditoría TRe');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpsertEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/tre', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_entry',
          entry: {
            period: newPeriod,
            tre_mn: Number(newMn),
            tre_me: Number(newMe),
            tre_ufv: Number(newUfv),
            source: newSource,
            verified: true,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error guardando periodo TRe');
      setEntries(json.entries || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando TRe');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/tre', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import_csv', csvText }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error importando CSV');
      setEntries(json.entries || []);
      setCsvText('');
      setShowCsvImport(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error importando CSV');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string, key: 'wa' | 'report') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const recentEntries = useMemo(() => [...entries].reverse().slice(0, 12), [entries]);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 sm:text-lg">
            <TrendingUp className="h-5 w-5 text-emerald-700" />
            Auditoría TRe (BCB) — Diagnóstico Express
          </h2>
          <p className="text-xs text-slate-500">
            Uso interno para validar alzas de cuota frente a la Tasa de Referencia del BCB y generar el bloque del informe pagado.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCsvImport((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          <FileSpreadsheet className="h-4 w-4" />
          {showCsvImport ? 'Ocultar CSV' : 'Importar CSV TRe'}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {showCsvImport && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 text-xs font-bold text-slate-800">
            Pegar filas CSV (formato: <code>YYYY-MM,tre_mn,tre_me,tre_ufv,fecha,fuente</code>)
          </p>
          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={4}
            placeholder={'period,tre_mn,tre_me,tre_ufv\n2026-11,3.77,3.18,3.39\n2026-12,3.78,3.19,3.40'}
            className="w-full rounded-xl border border-slate-300 bg-white p-2.5 font-mono text-xs text-slate-800"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={handleImportCsv}
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Procesar e Importar CSV
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calculator Form */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-700">
            <Calculator className="h-4 w-4 text-emerald-700" />
            Datos del Crédito a Auditar
          </h3>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Vincular a Orden QR (opcional)
              </label>
              <select
                value={selectedOrderId}
                onChange={(e) => handleOrderSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              >
                <option value="">Sin vincular (cálculo libre)</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.order_code} · {o.customer_name || 'Sin nombre'} ({o.bank_name || 'Banco s/d'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Moneda</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as TreCurrency)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              >
                <option value="BOB">Moneda Nacional (Bs.)</option>
                <option value="USD">Dólares (USD)</option>
                <option value="UFV">UFV</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Tipo de crédito</label>
              <select
                value={creditType}
                onChange={(e) => setCreditType(e.target.value as TreCreditType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              >
                <option value="vivienda">Vivienda</option>
                <option value="vivienda_interes_social">Vivienda Interés Social</option>
                <option value="consumo">Consumo</option>
                <option value="pyme">PyME</option>
                <option value="microcredito">Microcrédito</option>
                <option value="vehiculo">Vehicular</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Modalidad de tasa</label>
              <select
                value={rateModality}
                onChange={(e) => setRateModality(e.target.value as TreRateModality)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              >
                <option value="variable_tre_spread">Variable (TRe + Spread)</option>
                <option value="fija">Tasa Fija</option>
                <option value="mixta_fija_luego_variable">Mixta (Fija luego Variable)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Periodicidad revisión</label>
              <select
                value={reviewFrequency}
                onChange={(e) => setReviewFrequency(e.target.value as TreReviewFrequency)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              >
                <option value="mensual">Mensual</option>
                <option value="trimestral">Trimestral</option>
                <option value="semestral">Semestral</option>
                <option value="anual">Anual</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Mes desembolso / últ. revisión
              </label>
              <input
                type="month"
                value={referencePeriod}
                onChange={(e) => setReferencePeriod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Mes actual a comparar
              </label>
              <input
                type="month"
                value={targetPeriod}
                onChange={(e) => setTargetPeriod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                {isSpreadOnly ? 'Spread pactado (%)' : 'Tasa inicial pactada (%)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={initialRateOrSpreadPct}
                onChange={(e) => setInitialRateOrSpreadPct(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Banco (opcional)</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Ej. BNB, Unión, BMSC"
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={isSpreadOnly}
                  onChange={(e) => setIsSpreadOnly(e.target.checked)}
                />
                El porcentaje ingresado es solo Spread (sumar automáticamente la TRe inicial)
              </label>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Cuota anterior (Bs.)</label>
              <input
                type="number"
                step="1"
                value={previousInstallmentBs}
                onChange={(e) => setPreviousInstallmentBs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Cuota actual (Bs.)</label>
              <input
                type="number"
                step="1"
                value={currentInstallmentBs}
                onChange={(e) => setCurrentInstallmentBs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={submitting || loading}
              onClick={() => handleRunAudit(false)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Calculator className="h-3.5 w-3.5" />
              Calcular Auditoría
            </button>
            <button
              type="button"
              disabled={submitting || loading}
              onClick={() => handleRunAudit(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Calcular y Guardar
            </button>
          </div>
        </div>

        {/* Audit Result */}
        <div className="lg:col-span-7">
          {!latestAudit ? (
            <div className="flex h-full min-h-[280px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
              Completa los datos del crédito y presiona <strong>Calcular Auditoría</strong> para generar el semáforo TRe, comparativa y textos listos para el Diagnóstico Express.
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className={`rounded-xl border px-3.5 py-2.5 text-xs font-extrabold ${SEMAPHORE_STYLES[latestAudit.semaphore]}`}>
                {latestAudit.semaphoreLabel}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">TRe ({latestAudit.referencePeriod})</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">{latestAudit.treInitialPct}%</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">TRe ({latestAudit.currentPeriod})</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">{latestAudit.treCurrentPct}%</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Variación BCB</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {latestAudit.deltaPercentagePoints >= 0 ? '+' : ''}
                    {latestAudit.deltaPercentagePoints} pp ({latestAudit.deltaBasisPoints} pb)
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Alza Real vs. TRe</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {latestAudit.actualInstallmentIncreasePct}% vs {latestAudit.estimatedInstallmentIncreasePct}%
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-700">
                <p className="font-bold text-slate-900">Observaciones:</p>
                {latestAudit.observations.map((obs, idx) => (
                  <p key={idx} className="rounded-lg bg-slate-50 px-3 py-1.5">
                    • {obs}
                  </p>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600">Resumen WhatsApp</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(latestAudit.whatsappSummary, 'wa')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      {copiedKey === 'wa' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedKey === 'wa' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700">
                    {latestAudit.whatsappSummary}
                  </pre>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600">Bloque Informe Express</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(latestAudit.expressReportBlock, 'report')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      {copiedKey === 'report' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedKey === 'report' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700">
                    {latestAudit.expressReportBlock}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Historical Series & Quick Upsert */}
      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wide text-slate-700">
            Actualizar / Agregar Mes TRe ({entries.length} meses en serie)
          </h3>
          <form onSubmit={handleUpsertEntry} className="grid grid-cols-2 gap-2 text-xs">
            <input
              type="month"
              value={newPeriod}
              onChange={(e) => setNewPeriod(e.target.value)}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              required
            />
            <input
              type="text"
              value={newSource}
              onChange={(e) => setNewSource(e.target.value)}
              placeholder="Fuente BCB"
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
            />
            <input
              type="number"
              step="0.01"
              value={newMn}
              onChange={(e) => setNewMn(e.target.value)}
              placeholder="TRe MN %"
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              required
            />
            <input
              type="number"
              step="0.01"
              value={newMe}
              onChange={(e) => setNewMe(e.target.value)}
              placeholder="TRe ME %"
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              required
            />
            <input
              type="number"
              step="0.01"
              value={newUfv}
              onChange={(e) => setNewUfv(e.target.value)}
              placeholder="TRe UFV %"
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              required
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Guardar Mes
            </button>
          </form>

          {audits.length > 0 && (
            <div className="mt-4">
              <h4 className="mb-1.5 text-[11px] font-extrabold uppercase text-slate-600">
                Auditorías Guardadas ({audits.length})
              </h4>
              <div className="max-h-36 space-y-1.5 overflow-auto text-xs">
                {audits.slice(0, 10).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setLatestAudit(a)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left hover:bg-slate-100"
                  >
                    <span className="font-bold text-slate-800">
                      {a.input.customerName || a.input.bankName || a.input.creditType} · {a.referencePeriod}→{a.currentPeriod}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {a.deltaPercentagePoints >= 0 ? '+' : ''}{a.deltaPercentagePoints} pp
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wide text-slate-700">
            Últimos 12 Meses TRe Registrados
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-bold uppercase text-slate-500">
                  <th className="py-1.5 pr-3">Periodo</th>
                  <th className="py-1.5 pr-3">TRe MN (Bs.)</th>
                  <th className="py-1.5 pr-3">TRe ME (USD)</th>
                  <th className="py-1.5 pr-3">TRe UFV</th>
                  <th className="py-1.5">Fuente / Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEntries.map((row) => (
                  <tr key={row.period} className="hover:bg-slate-50">
                    <td className="py-1.5 pr-3 font-bold text-slate-900">{row.period}</td>
                    <td className="py-1.5 pr-3 font-semibold text-emerald-800">{row.tre_mn}%</td>
                    <td className="py-1.5 pr-3 text-slate-700">{row.tre_me}%</td>
                    <td className="py-1.5 pr-3 text-slate-700">{row.tre_ufv}%</td>
                    <td className="py-1.5 text-[11px] text-slate-500">
                      {row.verified ? 'Verificado' : 'Semilla'} · {row.source}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
