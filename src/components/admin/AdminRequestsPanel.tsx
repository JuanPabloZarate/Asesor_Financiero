'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileSearch,
  FlaskConical,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  XCircle,
  MessageSquareText,
} from 'lucide-react';
import type {
  ChatSession,
  ProcessFunnelSummary,
  ProcessMetricsSummary,
  ProcessRequest,
  ProcessRequestStatus,
  ProcessRequestType,
  QROrder,
} from '@/types';

interface AdminRequestsPanelProps {
  requests: ProcessRequest[];
  metrics: ProcessMetricsSummary;
  funnel: ProcessFunnelSummary | null;
  orders: QROrder[];
  sessions: ChatSession[];
  includeTests: boolean;
  testCount: number;
  loading: boolean;
  onToggleIncludeTests: () => void;
  onPurgeTests: () => Promise<number>;
  onRefresh: () => Promise<void>;
}

const STATUS_BADGES: Record<
  ProcessRequestStatus,
  { label: string; className: string }
> = {
  pendiente: {
    label: 'Pendiente',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  en_revision: {
    label: 'En revisión',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  confirmada: {
    label: 'Confirmada',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  rechazada: {
    label: 'Rechazada',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

const TYPE_LABELS: Record<ProcessRequestType, string> = {
  tester_rapido: 'Tester / Diagnóstico rápido',
  analisis_express: 'Análisis Express (Bs. 49)',
  asesoria_completa: 'Asesoría Completa',
  consulta_chat: 'Consulta Chat',
};

const SOURCE_LABELS: Record<ProcessRequest['source'], string> = {
  qr_order: 'Orden QR',
  diagnostico: 'Diagnóstico',
  chat_session: 'Sesión Chat',
  manual: 'Manual',
};

export default function AdminRequestsPanel({
  requests,
  metrics,
  funnel,
  orders,
  sessions,
  includeTests,
  testCount,
  loading,
  onToggleIncludeTests,
  onPurgeTests,
  onRefresh,
}: AdminRequestsPanelProps) {
  const PAGE_SIZE = 10;
  const [statusFilter, setStatusFilter] = useState<'all' | ProcessRequestStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ProcessRequestType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [purgingTests, setPurgingTests] = useState(false);
  const [purgeMessage, setPurgeMessage] = useState<string | null>(null);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (typeFilter !== 'all' && req.type !== typeFilter) return false;
      if (q) {
        const haystack = [
          req.customer_name,
          req.customer_phone,
          req.customer_city,
          req.bank_name,
          req.order_code,
          req.session_code,
          req.summary,
          req.admin_notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [requests, statusFilter, typeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRequests = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRequests.slice(start, start + PAGE_SIZE);
  }, [filteredRequests, safePage]);

  const handleUpdateRequest = async (
    req: ProcessRequest,
    action: 'confirm' | 'review' | 'reject',
    targetStatus: ProcessRequestStatus,
    customNotes?: string
  ) => {
    setUpdatingId(req.id);
    setActionError(null);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: req.id,
          orderId: req.order_id ?? undefined,
          orderCode: req.order_code ?? undefined,
          action,
          status: targetStatus,
          adminNotes: customNotes !== undefined ? customNotes : req.admin_notes ?? undefined,
          validatedBy: 'Panel Gestión Interna',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo actualizar la solicitud.');
      }
      setEditingNotesId(null);
      await onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Error al actualizar la solicitud.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNotesOnly = async (req: ProcessRequest) => {
    const actionMap: Record<ProcessRequestStatus, 'confirm' | 'review' | 'reject'> = {
      confirmada: 'confirm',
      en_revision: 'review',
      pendiente: 'review',
      rechazada: 'reject',
    };
    await handleUpdateRequest(req, actionMap[req.status], req.status, notesDraft);
  };

  const conversionPct =
    metrics.arrivedCount > 0
      ? ((metrics.analysisRequestsCount / metrics.arrivedCount) * 100).toFixed(1)
      : '0.0';

  const handlePurgeClick = async () => {
    setPurgingTests(true);
    setActionError(null);
    setPurgeMessage(null);
    try {
      const purged = await onPurgeTests();
      setPurgeMessage(
        purged > 0
          ? `Se limpiaron ${purged} registros de prueba (bases de conocimiento intactas).`
          : 'No había registros de prueba pendientes por limpiar.'
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Error al limpiar registros de prueba.'
      );
    } finally {
      setPurgingTests(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Control de Entorno: Producción vs Pruebas */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${
              includeTests
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {includeTests
              ? 'Vista: Producción + Pruebas'
              : 'Vista: Solo Producción (pruebas aisladas)'}
          </span>
          <span className="text-slate-500">
            Registros de prueba detectados:{' '}
            <strong className="text-slate-800">{testCount}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPage(1);
              onToggleIncludeTests();
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            {includeTests ? 'Ocultar pruebas' : `Mostrar pruebas (${testCount})`}
          </button>

          {testCount > 0 && (
            <button
              type="button"
              disabled={purgingTests}
              onClick={handlePurgeClick}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {purgingTests ? 'Limpiando...' : 'Limpiar pruebas'}
            </button>
          )}
        </div>
      </section>

      {purgeMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {purgeMessage}
        </div>
      )}

      {/* KPI Cards: Métricas Base */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
            <span>Cuántos llegaron</span>
            <Users className="h-4 w-4 text-slate-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {metrics.arrivedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {sessions.length} sesiones registradas · visitas y leads
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
            <span>Tester / Diagnóstico rápido</span>
            <Sparkles className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-sky-700">
            {metrics.testerRequestsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Solicitaron rápidamente su diagnóstico inicial
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
            <span>Solicitaron su análisis</span>
            <FileSearch className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">
            {metrics.analysisRequestsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {orders.length} órdenes QR · {conversionPct}% sobre llegadas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
            <span>Confirmación del proceso</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-amber-600">
              {metrics.pendingConfirmationCount}
            </span>
            <span className="text-xs font-semibold text-slate-500">pendientes</span>
            <span className="text-slate-300">·</span>
            <span className="text-xl font-extrabold text-emerald-600">
              {metrics.confirmedCount}
            </span>
            <span className="text-xs font-semibold text-slate-500">confirmadas</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.rejectedCount} rechazadas en total
          </p>
        </div>
      </section>

      {/* Embudo de Conversión (Funnel) */}
      {funnel && funnel.steps.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-extrabold text-slate-900">
                Embudo de Conversión del Proceso
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>
                Tester:{' '}
                <strong className="text-slate-800">{funnel.testerRatePct}%</strong>
              </span>
              <span>
                Análisis:{' '}
                <strong className="text-slate-800">{funnel.analysisRatePct}%</strong>
              </span>
              <span>
                Confirmación:{' '}
                <strong className="text-emerald-700">{funnel.confirmedRatePct}%</strong>
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {funnel.steps.map((step, idx) => {
              const widthPct = Math.max(
                step.count > 0 ? 8 : 0,
                Math.min(100, step.conversionFromStartPct)
              );
              const barColors = [
                'bg-slate-800',
                'bg-sky-600',
                'bg-emerald-600',
                'bg-emerald-500',
              ];
              return (
                <div
                  key={step.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">
                      {idx + 1}. {step.label}
                    </span>
                    <span className="font-extrabold text-slate-900">
                      {step.count}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${barColors[idx % barColors.length]}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Total: {step.conversionFromStartPct}%</span>
                    {idx > 0 && (
                      <span>Paso previo: {step.conversionFromPrevPct}%</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {actionError}
        </div>
      )}

      {/* Interactive Table / List of Requests */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Confirmación de Solicitudes del Proceso
            </h2>
            <p className="text-xs text-slate-500">
              Revisa diagnósticos rápidos y órdenes de análisis QR, confirma solicitudes o registra notas operativas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar cliente, banco, código..."
                className="w-56 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'all' | ProcessRequestType);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todos los tipos</option>
              <option value="tester_rapido">Tester rápido</option>
              <option value="analisis_express">Análisis Express</option>
              <option value="asesoria_completa">Asesoría Completa</option>
              <option value="consulta_chat">Consulta Chat</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | ProcessRequestStatus);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todos los estados</option>
              <option value="pendiente">Pendiente</option>
              <option value="en_revision">En revisión</option>
              <option value="confirmada">Confirmada</option>
              <option value="rechazada">Rechazada</option>
            </select>
          </div>
        </div>

        {loading && requests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Cargando solicitudes del proceso...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No hay solicitudes que coincidan con los filtros actuales.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginatedRequests.map((req) => {
              const badge = STATUS_BADGES[req.status];
              const isUpdating = updatingId === req.id;
              const isEditingNotes = editingNotesId === req.id;

              return (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {TYPE_LABELS[req.type]}
                      </span>
                      {req.isTest && (
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Prueba
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-slate-400">
                        {SOURCE_LABELS[req.source]}
                        {req.order_code ? ` · ${req.order_code}` : ''}
                        {req.session_code ? ` · ${req.session_code}` : ''}
                      </span>
                      {req.amount_bs ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700">
                          Bs. {req.amount_bs}
                        </span>
                      ) : null}
                    </div>

                    <p className="text-sm font-semibold text-slate-900">
                      {req.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        <strong className="text-slate-700">Cliente:</strong>{' '}
                        {req.customer_name || 'Anónimo'}
                        {req.customer_phone ? ` (${req.customer_phone})` : ''}
                      </span>
                      {req.customer_city && (
                        <span>
                          <strong className="text-slate-700">Ciudad:</strong>{' '}
                          {req.customer_city}
                        </span>
                      )}
                      {req.bank_name && (
                        <span>
                          <strong className="text-slate-700">Banco:</strong>{' '}
                          {req.bank_name}
                        </span>
                      )}
                      <span>
                        {new Date(req.updated_at || req.created_at).toLocaleString('es-BO')}
                      </span>
                    </div>

                    {req.admin_notes && !isEditingNotes && (
                      <p className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-700">
                        <strong className="font-semibold">Nota interna:</strong>{' '}
                        {req.admin_notes}
                      </p>
                    )}

                    {isEditingNotes && (
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          placeholder="Escribe una nota operativa o de seguimiento..."
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleSaveNotesOnly(req)}
                            className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            Guardar nota
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNotesId(null)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {req.status !== 'confirmada' && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateRequest(req, 'confirm', 'confirmada')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirmar solicitud
                      </button>
                    )}

                    {req.status !== 'en_revision' && req.status !== 'confirmada' && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateRequest(req, 'review', 'en_revision')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100 disabled:opacity-50"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        En revisión
                      </button>
                    )}

                    {req.status !== 'rechazada' && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateRequest(req, 'reject', 'rechazada')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Rechazar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingNotesId(req.id);
                        setNotesDraft(req.admin_notes || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      Nota
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredRequests.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredRequests.length)}
              </strong>{' '}
              de <strong className="text-slate-900">{filteredRequests.length}</strong>{' '}
              solicitudes
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Anterior
              </button>
              <span className="font-semibold text-slate-700">
                Página {safePage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
