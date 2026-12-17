'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Save,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  AIChatConversation,
  ConversationResolutionStatus,
  ServiceRequest,
} from '@/types';

interface AdminConversationsPanelProps {
  conversations: AIChatConversation[];
  serviceRequests: ServiceRequest[];
  loading: boolean;
  onRefresh: () => void | Promise<void>;
}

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

export default function AdminConversationsPanel({
  conversations,
  serviceRequests,
  loading,
  onRefresh,
}: AdminConversationsPanelProps) {
  const [filter, setFilter] = useState<'all' | ConversationResolutionStatus>('all');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(
    null
  );
  const [drafts, setDrafts] = useState<
    Record<string, { status: ConversationResolutionStatus; notes: string }>
  >({});
  const [savingSessionId, setSavingSessionId] = useState<string | null>(null);
  const [saveSuccessId, setSaveSuccessId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Strict guard: only worthwhile conversations requiring an advisor appear here
  const qualifiedConversations = useMemo(
    () => conversations.filter((c) => c.requiresAdvisor === true),
    [conversations]
  );

  const counts = useMemo(
    () => ({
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
    }),
    [qualifiedConversations]
  );

  const filteredConversations = useMemo(() => {
    if (filter === 'all') return qualifiedConversations;
    return qualifiedConversations.filter((c) => c.resolutionStatus === filter);
  }, [qualifiedConversations, filter]);

  const serviceRequestLookup = useMemo(() => {
    const byId = new Map<string, ServiceRequest>();
    const bySession = new Map<string, ServiceRequest>();
    for (const req of serviceRequests) {
      byId.set(req.id, req);
      if (req.session_id && !bySession.has(req.session_id)) {
        bySession.set(req.session_id, req);
      }
    }
    return { byId, bySession };
  }, [serviceRequests]);

  const toggleExpand = (conv: AIChatConversation) => {
    if (expandedSessionId === conv.sessionId) {
      setExpandedSessionId(null);
      return;
    }
    setExpandedSessionId(conv.sessionId);
    setDrafts((prev) => {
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

  const handleSaveResolution = async (conv: AIChatConversation) => {
    const draft = drafts[conv.sessionId] ?? {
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
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo guardar la resolución.');
      }
      setSaveSuccessId(conv.sessionId);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al actualizar la conversación.'
      );
    } finally {
      setSavingSessionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Total Calificadas
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {counts.all}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Solo chats que requieren asesor
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Pendientes
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">
            {counts.pending}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Esperando contacto de asesor
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            En Proceso
          </p>
          <p className="mt-1 text-2xl font-extrabold text-sky-700">
            {counts.in_progress}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            En seguimiento activo
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Resueltas
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {counts.resolved}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Casos atendidos y cerrados
          </p>
        </div>
      </section>

      {/* Queue List */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                Conversaciones Calificadas para Asesoría ({filteredConversations.length})
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200">
                <UserCheck className="h-3 w-3" />
                Filtro estricto: requiresAdvisor = true
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Solo se muestran conversaciones que requieren asesor humano para servicios especializados/pagados. Chats fuera de alcance, bloqueados por guardrails o consultas rápidas simples se excluyen automáticamente.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `Todas (${counts.all})` },
                { id: 'pending', label: `Pendientes (${counts.pending})` },
                {
                  id: 'in_progress',
                  label: `En Proceso (${counts.in_progress})`,
                },
                { id: 'resolved', label: `Resueltas (${counts.resolved})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  filter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && filteredConversations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            Cargando conversaciones calificadas...
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            No hay conversaciones calificadas que requieran asesor en esta vista.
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
              const draft = drafts[conv.sessionId] ?? {
                status: conv.resolutionStatus || 'pending',
                notes: conv.resolutionNotes || '',
              };
              const isSaving = savingSessionId === conv.sessionId;
              const showSaved = saveSuccessId === conv.sessionId;

              return (
                <div
                  key={conv.sessionId}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/40"
                >
                  {/* Header Row */}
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
                      onClick={() => toggleExpand(conv)}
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

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="border-t border-slate-200 bg-slate-50 p-4 sm:p-5">
                      <div className="grid gap-5 lg:grid-cols-3">
                        {/* Transcript Column */}
                        <div className="space-y-3 lg:col-span-2">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                              Transcripción ({conv.messages.length})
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

                        {/* Linked Request & Resolution Column */}
                        <div className="space-y-4">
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
                                    {linkedRequest.redirect_channel === 'whatsapp'
                                      ? 'WhatsApp'
                                      : 'Orden QR'}
                                  </span>
                                </div>
                                <p>
                                  <span className="font-semibold">Cliente:</span>{' '}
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
                                El cliente aún no completó una solicitud vinculada, pero la conversación calificó para seguimiento de asesor.
                              </p>
                            )}
                          </div>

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
                                    setDrafts((prev) => ({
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
                                  <option value="in_progress">En Proceso</option>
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
                                    setDrafts((prev) => ({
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
                                onClick={() => handleSaveResolution(conv)}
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
    </div>
  );
}
