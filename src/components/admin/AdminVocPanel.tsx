'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Eye,
  MessageSquareHeart,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type {
  VocEntry,
  VocSentiment,
  VocSource,
  VocStatus,
} from '@/types';

interface VocStats {
  total: number;
  nuevo: number;
  en_revision: number;
  atendido: number;
  archivado: number;
  bySentiment?: Record<VocSentiment, number>;
  topTopics?: Array<{ topic: string; count: number }>;
}

const STATUS_META: Record<VocStatus, { label: string; className: string }> = {
  nuevo: {
    label: 'Nuevo',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  en_revision: {
    label: 'En revisión',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  atendido: {
    label: 'Atendido',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  archivado: {
    label: 'Archivado',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

const SENTIMENT_META: Record<VocSentiment, { label: string; className: string }> = {
  positivo: {
    label: 'Positivo',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  neutral: {
    label: 'Neutral',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
  frustrado: {
    label: 'Frustrado',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

const SOURCE_LABELS: Record<VocSource, string> = {
  chat: 'Chat IA',
  diagnostico: 'Diagnóstico',
  orden_qr: 'Solicitud QR',
  manual: 'Registro Manual',
};

interface AdminVocPanelProps {
  refreshKey?: number;
  includeTests?: boolean;
}

export default function AdminVocPanel({
  refreshKey = 0,
  includeTests = false,
}: AdminVocPanelProps) {
  const [entries, setEntries] = useState<VocEntry[]>([]);
  const [stats, setStats] = useState<VocStats>({
    total: 0,
    nuevo: 0,
    en_revision: 0,
    atendido: 0,
    archivado: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | VocStatus>('all');
  const [sentimentFilter, setSentimentFilter] = useState<'all' | VocSentiment>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | VocSource>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newSentiment, setNewSentiment] = useState<VocSentiment>('neutral');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newBankName, setNewBankName] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editSentiment, setEditSentiment] = useState<VocSentiment>('neutral');
  const [editTags, setEditTags] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const fetchVoc = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('includeTests', includeTests ? 'true' : 'false');
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (sentimentFilter !== 'all') params.set('sentiment', sentimentFilter);
      if (sourceFilter !== 'all') params.set('source', sourceFilter);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());

      const qs = params.toString();
      const res = await fetch(`/api/admin/voc${qs ? `?${qs}` : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Error al cargar Voz del Cliente.');
      }
      setEntries(json.entries || []);
      if (json.stats) {
        setStats(json.stats);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error de conexión con Voz del Cliente.'
      );
    } finally {
      setLoading(false);
    }
  }, [includeTests, statusFilter, sentimentFilter, sourceFilter, searchQuery]);

  useEffect(() => {
    fetchVoc();
  }, [fetchVoc, refreshKey]);

  const handleUpdateEntry = async (
    id: string,
    payload: Partial<{
      status: VocStatus;
      topic: string;
      sentiment: VocSentiment;
      tags: string[];
      admin_notes: string | null;
    }>
  ) => {
    setError(null);
    try {
      const res = await fetch('/api/admin/voc', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo actualizar la entrada.');
      }
      setEditingId(null);
      await fetchVoc();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar VoC.');
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const tags = newTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/voc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: newMessage,
          topic: newTopic || undefined,
          sentiment: newSentiment,
          source: 'manual',
          status: 'nuevo',
          tags,
          customer_name: newCustomerName || undefined,
          bank_name: newBankName || undefined,
          admin_notes: newNotes || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo registrar el comentario.');
      }
      setShowCreateForm(false);
      setNewMessage('');
      setNewTopic('');
      setNewCustomerName('');
      setNewBankName('');
      setNewTags('');
      setNewNotes('');
      await fetchVoc();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar comentario.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI & Topics Summary */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-500">Total Voces</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-amber-700">Nuevos</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">{stats.nuevo}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-sky-700">En revisión</p>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-800">{stats.en_revision}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-emerald-700">Atendidos</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-800">{stats.atendido}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-rose-700">Frustrados</p>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-800">
            {stats.bySentiment?.frustrado ?? 0}
          </p>
        </div>
      </section>

      {stats.topTopics && stats.topTopics.length > 0 && (
        <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Temas frecuentes:
          </span>
          {stats.topTopics.map((t) => (
            <button
              key={t.topic}
              type="button"
              onClick={() => setSearchQuery(t.topic)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50"
            >
              <span>{t.topic}</span>
              <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-700">
                {t.count}
              </span>
            </button>
          ))}
        </section>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Main VoC Feed */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Voz del Cliente (Chat, Diagnósticos y Solicitudes)
            </h2>
            <p className="text-xs text-slate-500">
              Dudas reales, objeciones, reclamos y comentarios capturados para mejorar el servicio y la base de conocimiento.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar mensaje, tema o banco..."
                className="w-52 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | VocStatus)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todos los estados</option>
              <option value="nuevo">Nuevo</option>
              <option value="en_revision">En revisión</option>
              <option value="atendido">Atendido</option>
              <option value="archivado">Archivado</option>
            </select>

            <select
              value={sentimentFilter}
              onChange={(e) =>
                setSentimentFilter(e.target.value as 'all' | VocSentiment)
              }
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todo sentimiento</option>
              <option value="frustrado">Frustrado</option>
              <option value="neutral">Neutral</option>
              <option value="positivo">Positivo</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | VocSource)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todos los orígenes</option>
              <option value="chat">Chat IA</option>
              <option value="diagnostico">Diagnóstico</option>
              <option value="orden_qr">Solicitud QR</option>
              <option value="manual">Manual</option>
            </select>

            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar feedback
            </button>
          </div>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateEntry}
            className="border-b border-slate-200 bg-slate-50/80 p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Registrar Comentario / Voz del Cliente
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Tema
                </label>
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="Ej. TRe / Tasa variable"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Sentimiento
                </label>
                <select
                  value={newSentiment}
                  onChange={(e) => setNewSentiment(e.target.value as VocSentiment)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="neutral">Neutral</option>
                  <option value="frustrado">Frustrado</option>
                  <option value="positivo">Positivo</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Banco (opcional)
                </label>
                <input
                  type="text"
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  placeholder="Ej. Banco Unión"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Nombre cliente (opcional)
                </label>
                <input
                  type="text"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Nombre o referencia"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Etiquetas (separadas por coma)
                </label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="whatsapp, reclamo, seguro"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Mensaje o comentario del cliente *
              </label>
              <textarea
                required
                rows={3}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Transcribe la pregunta, queja o comentario del cliente..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Nota interna (opcional)
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Acción sugerida o seguimiento"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Guardar entrada'}
              </button>
            </div>
          </form>
        )}

        {loading && entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Cargando Voz del Cliente...
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No hay comentarios registrados con los filtros actuales.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map((entry) => {
              const statusBadge = STATUS_META[entry.status];
              const sentimentBadge = SENTIMENT_META[entry.sentiment];
              const isEditing = editingId === entry.id;

              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${sentimentBadge.className}`}
                      >
                        {sentimentBadge.label}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {SOURCE_LABELS[entry.source]}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        <MessageSquareHeart className="h-3 w-3" />
                        {entry.topic}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(entry.created_at).toLocaleString('es-BO')}
                      </span>
                    </div>

                    <blockquote className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800">
                      “{entry.message}”
                    </blockquote>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        <strong className="text-slate-700">Cliente:</strong>{' '}
                        {entry.customer_name || 'Visitante'}
                        {entry.customer_phone ? ` (${entry.customer_phone})` : ''}
                      </span>
                      {entry.bank_name && (
                        <span>
                          <strong className="text-slate-700">Banco:</strong>{' '}
                          {entry.bank_name}
                        </span>
                      )}
                      {entry.tags.length > 0 && (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          <Tag className="h-3 w-3 text-slate-400" />
                          {entry.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                            >
                              {tag}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>

                    {entry.admin_notes && !isEditing && (
                      <p className="rounded-lg bg-sky-50/70 px-3 py-1.5 text-xs text-sky-900">
                        <strong>Nota de revisión:</strong> {entry.admin_notes}
                      </p>
                    )}

                    {isEditing && (
                      <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="grid gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            value={editTopic}
                            onChange={(e) => setEditTopic(e.target.value)}
                            placeholder="Tema"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                          />
                          <select
                            value={editSentiment}
                            onChange={(e) =>
                              setEditSentiment(e.target.value as VocSentiment)
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                          >
                            <option value="positivo">Positivo</option>
                            <option value="neutral">Neutral</option>
                            <option value="frustrado">Frustrado</option>
                          </select>
                          <input
                            type="text"
                            value={editTags}
                            onChange={(e) => setEditTags(e.target.value)}
                            placeholder="Tags separados por coma"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Nota de revisión / seguimiento..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateEntry(entry.id, {
                                topic: editTopic,
                                sentiment: editSentiment,
                                tags: editTags
                                  .split(',')
                                  .map((t) => t.trim())
                                  .filter(Boolean),
                                admin_notes: editNotes || null,
                              })
                            }
                            className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white hover:bg-slate-800"
                          >
                            Guardar cambios
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {entry.status !== 'en_revision' && entry.status !== 'atendido' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateEntry(entry.id, { status: 'en_revision' })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Revisar
                      </button>
                    )}

                    {entry.status !== 'atendido' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateEntry(entry.id, { status: 'atendido' })
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Atendido
                      </button>
                    )}

                    {entry.status !== 'archivado' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateEntry(entry.id, { status: 'archivado' })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archivar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(entry.id);
                        setEditTopic(entry.topic);
                        setEditSentiment(entry.sentiment);
                        setEditTags(entry.tags.join(', '));
                        setEditNotes(entry.admin_notes || '');
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Notas / Tags
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
