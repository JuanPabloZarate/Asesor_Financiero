'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  QrCode,
  TrendingUp,
  Users,
  MessageSquare,
  BarChart3,
  AlertTriangle,
  Database,
  UserCheck,
  FileText,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ExternalLink,
  Save,
} from 'lucide-react';
import type {
  AIChatConversation,
  ChatInsight,
  ChatSession,
  ConversationResolutionStatus,
  QROrder,
  ServiceRequest,
} from '@/types';
import AdminTreModule from '@/components/AdminTreModule';

interface AdminResponse {
  orders: QROrder[];
  sessions: ChatSession[];
  insights: ChatInsight[];
  conversations: AIChatConversation[];
  serviceRequests: ServiceRequest[];
  storageBackend?: string;
}

const NODE_LABELS: Record<number, string> = {
  1: 'N1: Gancho / Bienvenida',
  2: 'N2: Calificación Express',
  3: 'N3: Propuesta y Objeciones',
  4: 'N4: Cierre y Cobro QR',
  5: 'N5: Validación y Post-venta',
  6: 'N6: Rescate / Abandono',
};

const ORDER_STATUS_BADGES: Record<
  QROrder['status'],
  { label: string; className: string }
> = {
  pending: {
    label: 'QR Generado',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  awaiting_validation: {
    label: 'Esperando Validación',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  approved: {
    label: 'Aprobado',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  rejected: {
    label: 'Rechazado',
    className: 'bg-rose-100 text-rose-900 border-rose-300',
  },
};

const RESOLUTION_STATUS_BADGES: Record<
  ConversationResolutionStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pendiente',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  in_progress: {
    label: 'En Proceso',
    className: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  resolved: {
    label: 'Resuelta',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
};

export default function AdminPage() {
  const [data, setData] = useState<AdminResponse>({
    orders: [],
    sessions: [],
    insights: [],
    conversations: [],
    serviceRequests: [],
  });
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<
    'all' | 'awaiting_validation' | 'pending' | 'approved' | 'rejected'
  >('all');
  const [conversationFilter, setConversationFilter] = useState<
    'all' | ConversationResolutionStatus
  >('all');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(
    null
  );
  const [resolutionDrafts, setResolutionDrafts] = useState<
    Record<string, { status: ConversationResolutionStatus; notes: string }>
  >({});
  const [savingSessionId, setSavingSessionId] = useState<string | null>(null);
  const [saveSuccessId, setSaveSuccessId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin', { cache: 'no-store' });
      if (!res.ok) throw new Error('Error al cargar datos del panel');
      const json = await res.json();
      setData({
        orders: json.orders || [],
        sessions: json.sessions || [],
        insights: json.insights || [],
        conversations: (json.conversations || []).filter(
          (c: AIChatConversation) => c.requiresAdvisor === true
        ),
        serviceRequests: json.serviceRequests || [],
        storageBackend: json.storageBackend ?? json.stats?.storageBackend,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo conectar con /api/admin'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  const handleOrderAction = async (
    order: QROrder,
    decision: 'approved' | 'rejected'
  ) => {
    setUpdatingOrderId(order.id);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          orderCode: order.order_code,
          status: decision,
          action: decision === 'approved' ? 'approve' : 'reject',
          validatedBy: 'Admin Panel',
        }),
      });
      if (!res.ok) throw new Error('Error al actualizar la orden');
      await fetchAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al procesar validación'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const toggleExpandConversation = (conv: AIChatConversation) => {
    if (expandedSessionId === conv.sessionId) {
      setExpandedSessionId(null);
      return;
    }
    setExpandedSessionId(conv.sessionId);
    setResolutionDrafts((prev) => {
      if (prev[conv.sessionId]) return prev;
      return {
        ...prev,
        [conv.sessionId]: {
          status: conv.resolutionStatus || 'pending',
          notes: conv.resolutionNotes || '',
        },
      };
    });
  };

  const handleConversationResolutionSave = async (conv: AIChatConversation) => {
    const draft = resolutionDrafts[conv.sessionId] ?? {
      status: conv.resolutionStatus || 'pending',
      notes: conv.resolutionNotes || '',
    };
    setSavingSessionId(conv.sessionId);
    setSaveSuccessId(null);
    setError(null);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_conversation',
          sessionId: conv.sessionId,
          resolutionStatus: draft.status,
          resolutionNotes: draft.notes.trim() || null,
          resolvedBy: 'Admin Panel',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Error al guardar la resolución');
      }
      setSaveSuccessId(conv.sessionId);
      await fetchAdminData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al actualizar el estado de resolución'
      );
    } finally {
      setSavingSessionId(null);
    }
  };

  const qualifiedConversations = useMemo(() => {
    return data.conversations.filter((c) => c.requiresAdvisor === true);
  }, [data.conversations]);

  const filteredConversations = useMemo(() => {
    if (conversationFilter === 'all') return qualifiedConversations;
    return qualifiedConversations.filter(
      (c) => c.resolutionStatus === conversationFilter
    );
  }, [qualifiedConversations, conversationFilter]);

  const conversationCounts = useMemo(() => {
    return {
      all: qualifiedConversations.length,
      pending: qualifiedConversations.filter(
        (c) => c.resolutionStatus === 'pending'
      ).length,
      in_progress: qualifiedConversations.filter(
        (c) => c.resolutionStatus === 'in_progress'
      ).length,
      resolved: qualifiedConversations.filter(
        (c) => c.resolutionStatus === 'resolved'
      ).length,
    };
  }, [qualifiedConversations]);

  const serviceRequestLookup = useMemo(() => {
    const byId = new Map<string, ServiceRequest>();
    const bySession = new Map<string, ServiceRequest>();
    for (const req of data.serviceRequests) {
      byId.set(req.id, req);
      if (req.session_id && !bySession.has(req.session_id)) {
        bySession.set(req.session_id, req);
      }
    }
    return { byId, bySession };
  }, [data.serviceRequests]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return data.orders;
    return data.orders.filter((o) => o.status === orderFilter);
  }, [data.orders, orderFilter]);

  const metrics = useMemo(() => {
    const totalSessions = data.sessions.length;
    const awaitingCount = data.orders.filter(
      (o) => o.status === 'awaiting_validation'
    ).length;
    const approvedOrders = data.orders.filter((o) => o.status === 'approved');
    const revenueBs = approvedOrders.reduce(
      (sum, o) => sum + (Number(o.amount_bs) || 0),
      0
    );
    const conversionRate =
      totalSessions > 0
        ? ((approvedOrders.length / totalSessions) * 100).toFixed(1)
        : '0.0';

    const nodeCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const utmMap: Record<string, { sessions: number; paid: number }> = {};

    for (const s of data.sessions) {
      const node = s.drop_off_node || s.current_node || 1;
      nodeCounts[node] = (nodeCounts[node] || 0) + 1;

      const utmKey = s.utm_campaign || s.utm_source || 'Orgánico / Directo';
      if (!utmMap[utmKey]) utmMap[utmKey] = { sessions: 0, paid: 0 };
      utmMap[utmKey].sessions += 1;
      if (s.status === 'paid') utmMap[utmKey].paid += 1;
    }

    const objectionCounts: Record<string, number> = {};
    for (const ins of data.insights) {
      const obj = ins.main_objection || 'ninguna';
      objectionCounts[obj] = (objectionCounts[obj] || 0) + 1;
    }

    return {
      totalSessions,
      awaitingCount,
      approvedCount: approvedOrders.length,
      revenueBs,
      conversionRate,
      nodeCounts,
      utmRows: Object.entries(utmMap),
      objectionRows: Object.entries(objectionCounts).sort((a, b) => b[1] - a[1]),
    };
  }, [data]);

  const insightBySession = useMemo(() => {
    const map = new Map<string, ChatInsight>();
    for (const ins of data.insights) {
      map.set(ins.session_id, ins);
    }
    return map;
  }, [data.insights]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Landing
            </Link>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                Panel Admin · Validación QR y Funnel
              </h1>
              <p className="text-xs text-slate-500">
                Aprueba pagos QR Simple Bolivia en 1 clic y analiza objeciones + atribución UTM
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {data.storageBackend && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                <Database className="h-3.5 w-3.5 text-emerald-600" />
                {data.storageBackend}
              </span>
            )}
            <button
              type="button"
              onClick={fetchAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Asesorías Calificadas</span>
              <UserCheck className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-sky-700">
              {conversationCounts.pending}{' '}
              <span className="text-base font-bold text-slate-500">
                / {conversationCounts.all}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pendientes que requieren asesor humano
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Por Validar (QR)</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-600">
              {metrics.awaitingCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Órdenes esperando aprobación manual
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Pagos Aprobados</span>
              <QrCode className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-emerald-700">
              {metrics.approvedCount}{' '}
              <span className="text-base font-bold text-slate-500">
                ({metrics.revenueBs} Bs.)
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ingresos validados vía QR Bolivia
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Sesiones de Chat</span>
              <Users className="h-4 w-4 text-slate-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {metrics.totalSessions}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Conversaciones registradas en el embudo
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Conversión Chat → QR</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {metrics.conversionRate}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Porcentaje de chats con pago aprobado
            </p>
          </div>
        </section>

        {/* Qualified Advisor Conversations Section */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                  Conversaciones Calificadas para Asesoría ({filteredConversations.length})
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200">
                  <UserCheck className="h-3 w-3" />
                  Solo requiere asesor (servicios especializados/pagados)
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Solo se muestran conversaciones calificadas para servicios pagados o especializados. Chats fuera de tema, bloqueados por guardrails o consultas rápidas simples se filtran automáticamente.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `Todas (${conversationCounts.all})` },
                  {
                    id: 'pending',
                    label: `Pendientes (${conversationCounts.pending})`,
                  },
                  {
                    id: 'in_progress',
                    label: `En Proceso (${conversationCounts.in_progress})`,
                  },
                  {
                    id: 'resolved',
                    label: `Resueltas (${conversationCounts.resolved})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setConversationFilter(tab.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    conversationFilter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredConversations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No hay conversaciones calificadas que requieran asesor en esta vista todavía.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredConversations.map((conv) => {
                const statusBadge =
                  RESOLUTION_STATUS_BADGES[conv.resolutionStatus || 'pending'];
                const isExpanded = expandedSessionId === conv.sessionId;
                const linkedRequest =
                  (conv.requestId
                    ? serviceRequestLookup.byId.get(conv.requestId)
                    : undefined) ??
                  serviceRequestLookup.bySession.get(conv.sessionId) ??
                  null;
                const draft = resolutionDrafts[conv.sessionId] ?? {
                  status: conv.resolutionStatus || 'pending',
                  notes: conv.resolutionNotes || '',
                };
                const isSaving = savingSessionId === conv.sessionId;
                const showSaved = saveSuccessId === conv.sessionId;

                return (
                  <div
                    key={conv.sessionId}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/40 transition"
                  >
                    {/* Summary Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-4 bg-white px-4 py-3.5 sm:px-5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusBadge.className}`}
                          >
                            {statusBadge.label}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {conv.sessionId}
                          </span>
                          {(conv.recommendedService || conv.serviceInterest) && (
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                              {conv.recommendedService || conv.serviceInterest}
                            </span>
                          )}
                          {linkedRequest && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                              <FileText className="h-3 w-3" />
                              Solicitud {linkedRequest.request_code}
                            </span>
                          )}
                          {conv.orderCode && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                              Orden {conv.orderCode}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {conv.contactInfo?.name ||
                              linkedRequest?.customer_name ||
                              'Cliente sin nombre'}
                          </span>
                          {(conv.contactInfo?.phone ||
                            linkedRequest?.customer_phone) && (
                            <span>
                              Tel:{' '}
                              {conv.contactInfo?.phone ||
                                linkedRequest?.customer_phone}
                            </span>
                          )}
                          {(conv.contactInfo?.bankName ||
                            linkedRequest?.bank_name) && (
                            <span>
                              Banco:{' '}
                              {conv.contactInfo?.bankName ||
                                linkedRequest?.bank_name}
                            </span>
                          )}
                          <span>
                            {conv.messageCount} mensajes · Último:{' '}
                            {new Date(conv.last_message_at).toLocaleString(
                              'es-BO'
                            )}
                          </span>
                        </div>

                        {conv.qualificationReason && (
                          <p className="text-xs text-slate-700">
                            <span className="font-bold text-slate-900">
                              Motivo de calificación:
                            </span>{' '}
                            {conv.qualificationReason}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpandConversation(conv)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-4 w-4" />
                            Ocultar detalle
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-4 w-4" />
                            Inspeccionar y Resolver
                          </>
                        )}
                      </button>
                    </div>

                    {/* Expanded Detail Panel */}
                    {isExpanded && (
                      <div className="border-t border-slate-200 bg-slate-50 p-4 sm:p-5">
                        <div className="grid gap-5 lg:grid-cols-3">
                          {/* Transcript Column (2/3) */}
                          <div className="space-y-3 lg:col-span-2">
                            <div className="flex items-center justify-between">
                              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                                Transcripción de la Conversación ({conv.messages.length})
                              </h3>
                              {conv.guardrailBlockedCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
                                  <ShieldAlert className="h-3 w-3" />
                                  {conv.guardrailBlockedCount} bloqueo(s) de guardrail
                                </span>
                              )}
                            </div>

                            {conv.quickAnalysisSummary && (
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                                <p className="font-bold text-emerald-900">
                                  Resumen de Análisis Rápido IA:
                                </p>
                                <p className="mt-1 whitespace-pre-wrap">
                                  {conv.quickAnalysisSummary}
                                </p>
                              </div>
                            )}

                            <div className="max-h-96 space-y-2.5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3.5">
                              {conv.messages.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  Sin mensajes registrados.
                                </p>
                              ) : (
                                conv.messages.map((msg) => {
                                  const isUser = msg.role === 'user';
                                  const isSystem = msg.role === 'system';
                                  return (
                                    <div
                                      key={msg.id}
                                      className={`rounded-xl p-3 text-xs ${
                                        isUser
                                          ? 'ml-6 border border-slate-200 bg-slate-100 text-slate-900'
                                          : isSystem
                                            ? 'border border-amber-200 bg-amber-50 text-amber-900'
                                            : 'mr-6 border border-sky-100 bg-sky-50/60 text-slate-900'
                                      }`}
                                    >
                                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                                        <span>
                                          {isUser
                                            ? 'Cliente'
                                            : isSystem
                                              ? 'Sistema'
                                              : 'Asesor IA (Gemini)'}
                                        </span>
                                        <span>
                                          {new Date(
                                            msg.created_at
                                          ).toLocaleString('es-BO')}
                                        </span>
                                      </div>
                                      <p className="whitespace-pre-wrap leading-relaxed">
                                        {msg.content}
                                      </p>
                                      {msg.blockedByGuardrail && (
                                        <p className="mt-1.5 inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                                          <ShieldAlert className="h-3 w-3" />
                                          Guardrail:{' '}
                                          {msg.guardrailReason ||
                                            'Fuera de alcance'}
                                        </p>
                                      )}
                                      {msg.recommendedService && (
                                        <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                                          Servicio recomendado:{' '}
                                          {msg.recommendedService}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>

                          {/* Linked Request & Resolution Column (1/3) */}
                          <div className="space-y-4">
                            {/* Linked Service Request */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                                Solicitud Guardada Vinculada
                              </h3>
                              {linkedRequest ? (
                                <div className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                                  <div className="flex items-center justify-between">
                                    <span className="font-extrabold text-slate-900">
                                      {linkedRequest.request_code}
                                    </span>
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                      {linkedRequest.redirect_channel ===
                                      'whatsapp'
                                        ? 'WhatsApp'
                                        : 'Orden QR'}
                                    </span>
                                  </div>
                                  <p>
                                    <span className="font-semibold">
                                      Cliente:
                                    </span>{' '}
                                    {linkedRequest.customer_name}
                                  </p>
                                  <p>
                                    <span className="font-semibold">
                                      Teléfono:
                                    </span>{' '}
                                    {linkedRequest.customer_phone}
                                  </p>
                                  {linkedRequest.customer_city && (
                                    <p>
                                      <span className="font-semibold">
                                        Ciudad:
                                      </span>{' '}
                                      {linkedRequest.customer_city}
                                    </p>
                                  )}
                                  {linkedRequest.bank_name && (
                                    <p>
                                      <span className="font-semibold">
                                        Banco:
                                      </span>{' '}
                                      {linkedRequest.bank_name}
                                    </p>
                                  )}
                                  <p>
                                    <span className="font-semibold">
                                      Servicio:
                                    </span>{' '}
                                    {linkedRequest.service_interest}
                                  </p>
                                  <p className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                                    {linkedRequest.summary}
                                  </p>
                                  {linkedRequest.whatsapp_url && (
                                    <a
                                      href={linkedRequest.whatsapp_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                      Abrir enlace WhatsApp generado
                                    </a>
                                  )}
                                </div>
                              ) : (
                                <p className="mt-2 text-xs text-slate-500">
                                  El cliente aún no completó el formulario de solicitud vinculada, pero la conversación calificó para seguimiento de asesor.
                                </p>
                              )}
                            </div>

                            {/* Resolution Update Form */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                                Gestión y Resolución
                              </h3>

                              <div className="mt-3 space-y-3">
                                <div>
                                  <label className="mb-1 block text-xs font-bold text-slate-700">
                                    Estado de resolución
                                  </label>
                                  <select
                                    value={draft.status}
                                    onChange={(e) =>
                                      setResolutionDrafts((prev) => ({
                                        ...prev,
                                        [conv.sessionId]: {
                                          ...draft,
                                          status: e.target
                                            .value as ConversationResolutionStatus,
                                        },
                                      }))
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-400 focus:outline-none"
                                  >
                                    <option value="pending">Pendiente</option>
                                    <option value="in_progress">
                                      En Proceso
                                    </option>
                                    <option value="resolved">Resuelta</option>
                                  </select>
                                </div>

                                <div>
                                  <label className="mb-1 block text-xs font-bold text-slate-700">
                                    Notas del asesor / resolución
                                  </label>
                                  <textarea
                                    rows={3}
                                    value={draft.notes}
                                    onChange={(e) =>
                                      setResolutionDrafts((prev) => ({
                                        ...prev,
                                        [conv.sessionId]: {
                                          ...draft,
                                          notes: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder="Ej: Contactado por WhatsApp, se agendó revisión de plan de pagos..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                                  />
                                </div>

                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() =>
                                    handleConversationResolutionSave(conv)
                                  }
                                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                                >
                                  <Save className="h-3.5 w-3.5" />
                                  {isSaving
                                    ? 'Guardando...'
                                    : 'Guardar Resolución'}
                                </button>

                                {showSaved && (
                                  <p className="text-center text-xs font-bold text-emerald-700">
                                    ✓ Resolución guardada correctamente
                                  </p>
                                )}

                                {conv.resolvedAt && (
                                  <p className="text-[11px] text-slate-500">
                                    Resuelta el{' '}
                                    {new Date(conv.resolvedAt).toLocaleString(
                                      'es-BO'
                                    )}
                                    {conv.resolvedBy
                                      ? ` por ${conv.resolvedBy}`
                                      : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* QR Orders Section */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                Órdenes de Pago QR ({filteredOrders.length})
              </h2>
              <p className="text-xs text-slate-500">
                Al aprobar, la sesión pasa a estado <code>paid</code> y el cliente recibe confirmación automática en el chat.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'awaiting_validation', label: 'Por validar' },
                  { id: 'pending', label: 'QR Generado' },
                  { id: 'approved', label: 'Aprobadas' },
                  { id: 'rejected', label: 'Rechazadas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOrderFilter(tab.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    orderFilter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No hay órdenes QR en esta vista todavía.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                    <th className="py-3 pr-4">Orden</th>
                    <th className="py-3 pr-4">Cliente / Banco</th>
                    <th className="py-3 pr-4">Monto</th>
                    <th className="py-3 pr-4">Caso / Plan de pagos</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((order) => {
                    const badge = ORDER_STATUS_BADGES[order.status];
                    const canValidate =
                      order.status === 'pending' ||
                      order.status === 'awaiting_validation';
                    const isBusy = updatingOrderId === order.id;

                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4">
                          <span className="font-extrabold text-slate-900">
                            {order.order_code}
                          </span>
                          <p className="text-[11px] text-slate-400">
                            {new Date(order.created_at).toLocaleString('es-BO')}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-slate-800">
                            {order.customer_name || 'Sin nombre'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {order.customer_phone || '—'} ·{' '}
                            {order.customer_city || 'Bolivia'}
                          </p>
                          {order.bank_name && (
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-700">
                              Banco: {order.bank_name}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 font-extrabold text-emerald-700">
                          {order.amount_bs} Bs.
                        </td>
                        <td className="max-w-[260px] py-3.5 pr-4 text-xs text-slate-600">
                          {order.case_description && (
                            <p className="line-clamp-2 text-slate-800">
                              {order.case_description}
                            </p>
                          )}
                          {order.payment_plan_file_name && (
                            <p className="mt-0.5 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              📎 {order.payment_plan_file_name}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {order.receipt_note || 'Sin nota de comprobante'}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          {canValidate ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOrderAction(order, 'approved')}
                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Aprobar Pago
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOrderAction(order, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Rechazar
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">
                              {order.validated_by
                                ? `Por ${order.validated_by}`
                                : 'Procesado'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Funnel & Insights Grid */}
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Drop-off by Node */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-emerald-600" />
              <h3 className="text-base font-extrabold text-slate-900">
                Embudo por Nodo (Drop-off)
              </h3>
            </div>
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6].map((node) => {
                const count = metrics.nodeCounts[node] || 0;
                const pct =
                  metrics.totalSessions > 0
                    ? Math.round((count / metrics.totalSessions) * 100)
                    : 0;
                return (
                  <div key={node}>
                    <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                      <span>{NODE_LABELS[node]}</span>
                      <span>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top Objections */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-amber-600" />
              <h3 className="text-base font-extrabold text-slate-900">
                Objeciones Detectadas
              </h3>
            </div>
            {metrics.objectionRows.length === 0 ? (
              <p className="text-xs text-slate-500">
                Aún no hay insights etiquetados.
              </p>
            ) : (
              <div className="space-y-2.5">
                {metrics.objectionRows.map(([obj, count]) => (
                  <div
                    key={obj}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-bold capitalize text-slate-800">
                      {obj.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-extrabold text-slate-700 ring-1 ring-slate-200">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* UTM Attribution */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-slate-800" />
              <h3 className="text-base font-extrabold text-slate-900">
                Atribución UTM / Campañas
              </h3>
            </div>
            {metrics.utmRows.length === 0 ? (
              <p className="text-xs text-slate-500">
                Sin tráfico registrado todavía.
              </p>
            ) : (
              <div className="space-y-2.5">
                {metrics.utmRows.map(([utm, stats]) => (
                  <div
                    key={utm}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{utm}</p>
                      <p className="text-[11px] text-slate-500">
                        {stats.sessions} sesiones
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-extrabold text-emerald-800">
                      {stats.paid} pagados
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Chat Sessions */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="mb-4 text-base font-extrabold text-slate-900 sm:text-lg">
            Sesiones Recientes y Voz del Cliente ({data.sessions.length})
          </h2>
          {data.sessions.length === 0 ? (
            <p className="text-sm text-slate-500">
              Aún no hay conversaciones registradas.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-bold uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Sesión</th>
                    <th className="py-2.5 pr-4">Cliente</th>
                    <th className="py-2.5 pr-4">Nodo / Estado</th>
                    <th className="py-2.5 pr-4">Origen UTM</th>
                    <th className="py-2.5">Dolor / Frase clave (Insight)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.sessions.slice(0, 20).map((s) => {
                    const ins = insightBySession.get(s.id);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-bold text-slate-900">
                          {s.session_code}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {s.customer_name || 'Visitante anónimo'}{' '}
                          {s.customer_city ? `(${s.customer_city})` : ''}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="font-semibold text-slate-800">
                            Nodo {s.current_node}
                          </span>{' '}
                          ·{' '}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-slate-500">
                          {s.utm_campaign || s.utm_source || 'Directo'}
                        </td>
                        <td className="py-3 text-slate-600">
                          {ins?.pain_point_quote || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* TRe Audit & BCB Historical Series */}
        <AdminTreModule orders={data.orders} />
      </main>
    </div>
  );
}
