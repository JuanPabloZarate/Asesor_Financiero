'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Database,
  Lock,
  LogOut,
  MessageSquareHeart,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import AdminRequestsPanel from '@/components/admin/AdminRequestsPanel';
import AdminConversationsPanel from '@/components/admin/AdminConversationsPanel';
import AdminKnowledgeBasePanel from '@/components/admin/AdminKnowledgeBasePanel';
import AdminVocPanel from '@/components/admin/AdminVocPanel';
import AdminTreModule from '@/components/AdminTreModule';
import type {
  AIChatConversation,
  ChatSession,
  ProcessFunnelSummary,
  ProcessMetricsSummary,
  ProcessRequest,
  QROrder,
  ServiceRequest,
} from '@/types';

type AdminTab =
  | 'solicitudes'
  | 'asesorias_ia'
  | 'conocimiento'
  | 'voz_cliente'
  | 'auditoria_tre';

interface AdminOverviewData {
  orders: QROrder[];
  sessions: ChatSession[];
  requests: ProcessRequest[];
  conversations: AIChatConversation[];
  serviceRequests: ServiceRequest[];
  processMetrics: ProcessMetricsSummary;
  funnel: ProcessFunnelSummary | null;
  testCount: number;
  storageBackend?: string;
}

const EMPTY_METRICS: ProcessMetricsSummary = {
  arrivedCount: 0,
  testerRequestsCount: 0,
  analysisRequestsCount: 0,
  pendingConfirmationCount: 0,
  confirmedCount: 0,
  rejectedCount: 0,
  testCount: 0,
};

export default function AdminDashboard() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<string>('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('solicitudes');
  const [includeTests, setIncludeTests] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [overviewLoaded, setOverviewLoaded] = useState(false);
  const [kbRefreshKey, setKbRefreshKey] = useState(0);
  const [vocRefreshKey, setVocRefreshKey] = useState(0);
  const [dataError, setDataError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData>({
    orders: [],
    sessions: [],
    requests: [],
    conversations: [],
    serviceRequests: [],
    processMetrics: EMPTY_METRICS,
    funnel: null,
    testCount: 0,
  });

  const checkSession = useCallback(async () => {
    setAuthChecking(true);
    try {
      const res = await fetch('/api/admin/auth', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.authenticated) {
          setAuthenticated(true);
          setAdminUser(json.user?.username || 'admi');
          return;
        }
      }
      setAuthenticated(false);
    } catch {
      setAuthenticated(false);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  const fetchOverview = useCallback(
    async (testsFlag = includeTests) => {
      setLoadingData(true);
      setDataError(null);
      try {
        const res = await fetch(
          `/api/admin?includeTests=${testsFlag ? 'true' : 'false'}`,
          { cache: 'no-store' }
        );
        if (res.status === 401) {
          setAuthenticated(false);
          return;
        }
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || 'Error al cargar métricas y solicitudes.');
        }
        setOverview({
          orders: json.orders || [],
          sessions: json.sessions || [],
          requests: json.requests || [],
          conversations: (json.conversations || []).filter(
            (c: AIChatConversation) => c.requiresAdvisor === true
          ),
          serviceRequests: json.serviceRequests || [],
          processMetrics: json.processMetrics || EMPTY_METRICS,
          funnel: json.funnel || null,
          testCount: json.testCount ?? json.processMetrics?.testCount ?? 0,
          storageBackend: json.stats?.storageBackend,
        });
        setOverviewLoaded(true);
      } catch (err) {
        setDataError(
          err instanceof Error ? err.message : 'No se pudo conectar con /api/admin'
        );
      } finally {
        setLoadingData(false);
      }
    },
    [includeTests]
  );

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    if (
      authenticated &&
      !overviewLoaded &&
      (activeTab === 'solicitudes' ||
        activeTab === 'asesorias_ia' ||
        activeTab === 'auditoria_tre')
    ) {
      fetchOverview(includeTests);
    }
  }, [authenticated, activeTab, overviewLoaded, includeTests, fetchOverview]);

  const handleToggleIncludeTests = () => {
    const next = !includeTests;
    setIncludeTests(next);
    if (
      activeTab === 'solicitudes' ||
      activeTab === 'asesorias_ia' ||
      activeTab === 'auditoria_tre'
    ) {
      fetchOverview(next);
    }
  };

  const handlePurgeTests = async (): Promise<number> => {
    const res = await fetch('/api/admin?scope=tests', { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.error || 'No se pudieron limpiar los datos de prueba.');
    }
    await fetchOverview(includeTests);
    return json.purged?.totalPurged ?? 0;
  };

  const handleRefreshActiveTab = () => {
    if (activeTab === 'conocimiento') {
      setKbRefreshKey((k) => k + 1);
    } else if (activeTab === 'voz_cliente') {
      setVocRefreshKey((k) => k + 1);
    } else {
      fetchOverview(includeTests);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setLoginError(json.error || 'Usuario o contraseña incorrectos.');
        return;
      }
      setAuthenticated(true);
      setAdminUser(json.user?.username || username.trim());
      setPassword('');
    } catch {
      setLoginError('Error de red al intentar iniciar sesión.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth', { method: 'DELETE' });
    } finally {
      setAuthenticated(false);
      setOverviewLoaded(false);
      setAdminUser('');
      setUsername('');
      setPassword('');
    }
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-200">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-6 py-4 text-sm font-semibold">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-400" />
          <span>Verificando sesión interna...</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                Gestión Interna del Servicio
              </h1>
              <p className="text-xs text-slate-400">
                Acceso restringido · Asesor Bancario
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-300"
              >
                Usuario
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ingresa tu usuario"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-300"
              >
                Contraseña
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa tu contraseña"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {loginError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-60"
            >
              {loggingIn ? 'Ingresando...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                Gestión Interna · Control del Servicio
              </h1>
              <p className="text-xs text-slate-500">
                Solicitudes del proceso, Bases de conocimiento y Voz del cliente
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {overview.storageBackend && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                <Database className="h-3.5 w-3.5 text-emerald-600" />
                {overview.storageBackend}
              </span>
            )}
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              Sesión: {adminUser}
            </span>
            <button
              type="button"
              onClick={handleRefreshActiveTab}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`}
              />
              Actualizar
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('solicitudes')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-extrabold transition ${
              activeTab === 'solicitudes'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" />
            1. Solicitudes y Métricas Base
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('asesorias_ia')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-extrabold transition ${
              activeTab === 'asesorias_ia'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            2. Asesorías Calificadas (IA)
            {overview.conversations.filter(
              (c) => c.resolutionStatus === 'pending'
            ).length > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                {
                  overview.conversations.filter(
                    (c) => c.resolutionStatus === 'pending'
                  ).length
                }
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('conocimiento')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-extrabold transition ${
              activeTab === 'conocimiento'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            3. Bases de Conocimiento
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('voz_cliente')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-extrabold transition ${
              activeTab === 'voz_cliente'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquareHeart className="h-4 w-4" />
            4. Voz del Cliente
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('auditoria_tre')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-extrabold transition ${
              activeTab === 'auditoria_tre'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Auditoría TRe (BCB)
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {dataError && (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            {dataError}
          </div>
        )}

        {activeTab === 'solicitudes' && (
          <AdminRequestsPanel
            requests={overview.requests}
            metrics={overview.processMetrics}
            funnel={overview.funnel}
            orders={overview.orders}
            sessions={overview.sessions}
            includeTests={includeTests}
            testCount={overview.testCount}
            loading={loadingData}
            onToggleIncludeTests={handleToggleIncludeTests}
            onPurgeTests={handlePurgeTests}
            onRefresh={() => fetchOverview(includeTests)}
          />
        )}

        {activeTab === 'asesorias_ia' && (
          <AdminConversationsPanel
            conversations={overview.conversations}
            serviceRequests={overview.serviceRequests}
            loading={loadingData}
            onRefresh={() => fetchOverview(includeTests)}
          />
        )}

        {activeTab === 'conocimiento' && (
          <AdminKnowledgeBasePanel refreshKey={kbRefreshKey} />
        )}

        {activeTab === 'voz_cliente' && (
          <AdminVocPanel refreshKey={vocRefreshKey} includeTests={includeTests} />
        )}

        {activeTab === 'auditoria_tre' && (
          <AdminTreModule orders={overview.orders} />
        )}
      </main>
    </div>
  );
}
