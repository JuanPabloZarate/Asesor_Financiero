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
} from 'lucide-react';
import type { ChatInsight, ChatSession, QROrder } from '@/types';
import AdminTreModule from '@/components/AdminTreModule';
import AdminKbModule from '@/components/AdminKbModule';

interface AdminResponse {
  orders: QROrder[];
  sessions: ChatSession[];
  insights: ChatInsight[];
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

export default function AdminPage() {
  const [data, setData] = useState<AdminResponse>({
    orders: [],
    sessions: [],
    insights: [],
  });
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<
    'all' | 'awaiting_validation' | 'pending' | 'approved' | 'rejected'
  >('all');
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
        storageBackend: json.storageBackend,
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
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

        {/* Centros de Conocimiento (6 Mini-Apps) */}
        <AdminKbModule />
      </main>
    </div>
  );
}
