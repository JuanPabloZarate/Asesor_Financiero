'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import type { KbDomainId, KbDomainSnapshot, KbIngestionLog } from '@/lib/kb/core/types';

export default function AdminKbModule() {
  const [domains, setDomains] = useState<KbDomainSnapshot[]>([]);
  const [logs, setLogs] = useState<KbIngestionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadKb = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/kb', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setDomains(json.domains ?? []);
        setLogs(json.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKb();
  }, [loadKb]);

  async function handleRunWeekly(domainId?: KbDomainId) {
    setRunning(true);
    try {
      const res = await fetch('/api/admin/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'extract', domainId }),
      });
      if (res.ok) {
        const json = await res.json();
        setDomains(json.domains ?? []);
        setLogs(json.logs ?? []);
      }
    } finally {
      setRunning(false);
    }
  }

  async function handleApproveDraft(domainId: KbDomainId) {
    setRunning(true);
    try {
      const res = await fetch('/api/admin/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', domainId }),
      });
      if (res.ok) {
        await loadKb();
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 sm:text-lg">
            <Database className="h-5 w-5 text-emerald-600" />
            Centros de Conocimiento (6 Mini-Apps · Actualización Semanal)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Bancos Bolivia, ASFI, Ley 393, BCB/CIEX, APS Seguros y Google News Bolivia.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={() => handleRunWeekly()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
          <span>Ejecutar actualización semanal ahora</span>
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Cargando estado de las 6 mini-apps...</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {domains.map((d) => (
            <div
              key={d.domainId}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">{d.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      d.draftCount > 0
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {d.draftCount > 0 ? `${d.draftCount} borrador` : 'Publicado'}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600">{d.sourceSummary}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Registros: {d.publishedCount} · Hash: {d.contentHash}
                </p>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => handleRunWeekly(d.domainId)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  Revisar
                </button>
                {d.draftCount > 0 && (
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => handleApproveDraft(d.domainId)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Aprobar borrador
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {logs.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Últimas ejecuciones semanales
          </h3>
          <div className="space-y-1.5 text-[11px] text-slate-600">
            {logs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{log.domainId}</strong> · {log.message}
                </span>
                <span className="text-slate-400">
                  {new Date(log.runAt).toLocaleString('es-BO')} ({log.status})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
