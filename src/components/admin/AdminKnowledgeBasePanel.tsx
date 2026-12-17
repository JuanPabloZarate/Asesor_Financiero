'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type {
  KnowledgeBaseCategory,
  KnowledgeBaseItem,
  KnowledgeBaseStatus,
} from '@/types';

interface KbStats {
  total: number;
  activo: number;
  en_revision: number;
  borrador: number;
  desactualizado: number;
}

const STATUS_META: Record<
  KnowledgeBaseStatus,
  { label: string; className: string }
> = {
  activo: {
    label: 'Activo',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  en_revision: {
    label: 'En revisión',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  borrador: {
    label: 'Borrador',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
  desactualizado: {
    label: 'Desactualizado',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

const CATEGORY_LABELS: Record<KnowledgeBaseCategory, string> = {
  producto: 'Producto',
  normativa_asfi: 'Normativa ASFI / BCB',
  objeciones: 'Objeciones',
  playbook: 'Playbook Comercial',
  respuestas_rapidas: 'Respuestas Rápidas',
  faq: 'Preguntas Frecuentes',
  bancos: 'Bancos y Entidades',
};

interface AdminKnowledgeBasePanelProps {
  refreshKey?: number;
}

const PAGE_SIZE = 10;

export default function AdminKnowledgeBasePanel({
  refreshKey = 0,
}: AdminKnowledgeBasePanelProps) {
  const [items, setItems] = useState<KnowledgeBaseItem[]>([]);
  const [stats, setStats] = useState<KbStats>({
    total: 0,
    activo: 0,
    en_revision: 0,
    borrador: 0,
    desactualizado: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | KnowledgeBaseStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | KnowledgeBaseCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingItem, setEditingItem] = useState<KnowledgeBaseItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<KnowledgeBaseCategory>('normativa_asfi');
  const [formStatus, setFormStatus] = useState<KnowledgeBaseStatus>('borrador');
  const [formSummary, setFormSummary] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const fetchKb = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());

      const qs = params.toString();
      const res = await fetch(`/api/admin/knowledge-base${qs ? `?${qs}` : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Error al cargar las bases de conocimiento.');
      }
      setItems(json.items || []);
      if (json.stats) {
        setStats(json.stats);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error de conexión con la base de conocimiento.'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    fetchKb();
  }, [fetchKb, refreshKey]);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = items.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormCategory('normativa_asfi');
    setFormStatus('borrador');
    setFormSummary('');
    setFormContent('');
    setFormTags('');
    setFormNotes('');
    setShowCreateForm(true);
  };

  const openEditModal = (item: KnowledgeBaseItem) => {
    setShowCreateForm(false);
    setEditingItem(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormStatus(item.status);
    setFormSummary(item.summary);
    setFormContent(item.content);
    setFormTags(item.tags.join(', '));
    setFormNotes(item.notes || '');
  };

  const handleQuickStatusChange = async (
    item: KnowledgeBaseItem,
    nextStatus: KnowledgeBaseStatus
  ) => {
    setError(null);
    try {
      const res = await fetch('/api/admin/knowledge-base', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo actualizar el estado.');
      }
      await fetchKb();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cambiar el estado.');
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const tags = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      const isEditing = Boolean(editingItem);
      const res = await fetch('/api/admin/knowledge-base', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEditing
            ? {
                id: editingItem!.id,
                title: formTitle,
                category: formCategory,
                status: formStatus,
                summary: formSummary,
                content: formContent,
                tags,
                notes: formNotes || null,
              }
            : {
                title: formTitle,
                category: formCategory,
                status: formStatus,
                summary: formSummary,
                content: formContent,
                tags,
                notes: formNotes || null,
              }
        ),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo guardar el registro.');
      }
      setShowCreateForm(false);
      setEditingItem(null);
      await fetchKb();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-500">Total Entradas</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-emerald-700">Activo</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-800">{stats.activo}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-amber-700">En revisión</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">{stats.en_revision}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-600">Borrador</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-800">{stats.borrador}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-rose-700">Desactualizado</p>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-800">{stats.desactualizado}</p>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Toolbar & Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Bases de Conocimiento y Estado Editorial
            </h2>
            <p className="text-xs text-slate-500">
              Controla el estado de vigencia (Activo, En revisión, Borrador, Desactualizado) de cada base usada por el asesor y el chat.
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
                placeholder="Buscar título, contenido o tag..."
                className="w-52 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | KnowledgeBaseStatus);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todos los estados</option>
              <option value="activo">Activo</option>
              <option value="en_revision">En revisión</option>
              <option value="borrador">Borrador</option>
              <option value="desactualizado">Desactualizado</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'all' | KnowledgeBaseCategory);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Todas las categorías</option>
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva entrada
            </button>
          </div>
        </div>

        {/* Create / Edit Form */}
        {(showCreateForm || editingItem) && (
          <form
            onSubmit={handleSubmitForm}
            className="border-b border-slate-200 bg-slate-50/80 p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingItem ? `Editar: ${editingItem.title}` : 'Nueva Base de Conocimiento'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setEditingItem(null);
                }}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ej. Carta de Reclamo ASFI por TRe"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Categoría
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as KnowledgeBaseCategory)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Estado
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as KnowledgeBaseStatus)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="activo">Activo</option>
                    <option value="en_revision">En revisión</option>
                    <option value="borrador">Borrador</option>
                    <option value="desactualizado">Desactualizado</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Resumen corto
                </label>
                <input
                  type="text"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  placeholder="Descripción breve para el panel"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Etiquetas (separadas por coma)
                </label>
                <input
                  type="text"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder="tre, asfi, vivienda"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Contenido / Regla / Texto base *
              </label>
              <textarea
                required
                rows={4}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                placeholder="Detalle completo del conocimiento, argumento o normativa..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Notas internas de revisión
              </label>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Ej. Pendiente validar circular BCB de diciembre"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setEditingItem(null);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Crear entrada'}
              </button>
            </div>
          </form>
        )}

        {/* List of KB items */}
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Cargando bases de conocimiento...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No se encontraron entradas con los filtros seleccionados.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginatedItems.map((item) => {
              const statusBadge = STATUS_META[item.status];
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        <BookOpen className="h-3 w-3 text-slate-500" />
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Actualizado:{' '}
                        {new Date(item.updated_at).toLocaleDateString('es-BO', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {item.summary}
                    </p>
                    <p className="line-clamp-2 text-xs text-slate-500">
                      {item.content}
                    </p>

                    {item.tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Tag className="h-3 w-3 text-slate-400" />
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {item.notes && (
                      <p className="rounded-lg bg-amber-50/70 px-3 py-1.5 text-xs text-amber-900">
                        <strong>Nota:</strong> {item.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <select
                      aria-label={`Cambiar estado de ${item.title}`}
                      value={item.status}
                      onChange={(e) =>
                        handleQuickStatusChange(
                          item,
                          e.target.value as KnowledgeBaseStatus
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="activo">Activo</option>
                      <option value="en_revision">En revisión</option>
                      <option value="borrador">Borrador</option>
                      <option value="desactualizado">Desactualizado</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, items.length)}
              </strong>{' '}
              de <strong className="text-slate-900">{items.length}</strong>{' '}
              entradas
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
