'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  CheckCircle2,
  Landmark,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import HeroAmbientBg from '@/components/HeroAmbientBg';
import SecurityDiagnosticWizard from '@/components/SecurityDiagnosticWizard';
import FastSecurityServiceModal from '@/components/FastSecurityServiceModal';
import ChatWidget from '@/components/ChatWidget';
import type {
  SecurityDiagnosticInput,
  SecurityDiagnosticResult,
} from '@/types';

interface CuposState {
  slug: string;
  totalCupos: number;
  usados: number;
  disponibles: number;
}

export default function SeguridadDineroPage() {
  const [chatOpen, setChatOpen] = useState(false);
  const [fastModalOpen, setFastModalOpen] = useState(false);
  const [diagnosticInput, setDiagnosticInput] =
    useState<SecurityDiagnosticInput | null>(null);
  const [diagnosticResult, setDiagnosticResult] =
    useState<SecurityDiagnosticResult | null>(null);
  const [cupos, setCupos] = useState<CuposState | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchCupos = async () => {
      try {
        const res = await fetch('/api/cupos?slug=asesoria-seguridad-asfi', {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as CuposState;
        if (!cancelled && typeof data.disponibles === 'number') {
          setCupos(data);
        }
      } catch {
        // Non-blocking fallback
      }
    };
    fetchCupos();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleBookFromWizard = (
    input: SecurityDiagnosticInput,
    result: SecurityDiagnosticResult
  ) => {
    setDiagnosticInput(input);
    setDiagnosticResult(result);
    setFastModalOpen(true);
  };

  const handleOpenDirectFastService = () => {
    setFastModalOpen(true);
  };

  const totalCupos = cupos?.totalCupos ?? 50;
  const disponibles = cupos?.disponibles ?? 50;

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-slate-950 text-white">
      {/* Sticky Dark Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-ab-dark.svg"
              alt="Logo Asesor Bancario"
              className="h-8 w-8 rounded-xl shadow-sm sm:h-9 sm:w-9"
            />
            <span className="text-[15px] font-extrabold tracking-tight text-white sm:text-base">
              Asesor Bancario
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="hidden min-h-[40px] items-center rounded-xl px-2.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-900 hover:text-white sm:inline-flex"
            >
              Créditos y cuotas
            </Link>
            <button
              type="button"
              onClick={handleOpenDirectFastService}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-emerald-400 sm:text-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Reservar cupo (Bs 89.-)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero + Dual Entry */}
      <main className="relative flex-1 overflow-hidden pb-28 pt-8 sm:pb-24 sm:pt-12 lg:pt-14">
        <HeroAmbientBg />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          {/* Hero Header */}
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300 sm:text-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Asesoría Financiera Independiente · Bolivia
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-300 sm:text-xs">
                <Users className="h-3.5 w-3.5" />
                Quedan {disponibles} de {totalCupos} cupos hoy
              </span>
            </div>

            <h1 className="text-[28px] font-extrabold leading-[1.16] tracking-tight text-white sm:text-4xl lg:text-[46px]">
              ¿Dónde está mi dinero seguro{' '}
              <span className="text-emerald-400">hoy 17/12/2026</span>?
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-300 sm:text-lg">
              Si sientes incertidumbre por llamadas sospechosas, aplicaciones en
              tu celular o movimientos que no reconoces, respira tranquilo.
              Evaluamos tu situación paso a paso, sin alarmismo, para que sepas{' '}
              <strong className="text-white">
                cómo resguardar tus ahorros en entidades reguladas por ASFI
              </strong>{' '}
              y qué hacer hoy mismo.
            </p>

            {/* Dual Entry CTAs in Hero */}
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href="#diagnostico-seguridad"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-5 py-3 text-sm font-extrabold text-emerald-200 transition hover:bg-emerald-500/25 sm:w-auto"
              >
                <ArrowDown className="h-4 w-4 text-emerald-400" />
                <span>Hacer diagnóstico gratuito (3 pasos)</span>
              </a>

              <button
                type="button"
                onClick={handleOpenDirectFastService}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 sm:w-auto"
              >
                <Sparkles className="h-4 w-4" />
                <span>Servicio Rápido / Reservar cupo (Bs 89.-)</span>
              </button>
            </div>

            {/* Independent Advisory Notice */}
            <div className="mx-auto mt-5 inline-flex max-w-xl items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-2.5 text-left text-xs text-slate-300">
              <Lock className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">Tranquilidad y privacidad:</strong>{' '}
                Somos asesoría independiente. No somos un banco ni te pedimos
                contraseñas, PIN, códigos OTP o tokens.
              </span>
            </div>
          </div>

          {/* Wizard + Direct Fast Service Card */}
          <div className="mt-10 grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <SecurityDiagnosticWizard
                onBookFastService={handleBookFromWizard}
                onOpenChatHelp={() => setChatOpen(true)}
              />
            </div>

            <div className="space-y-5 lg:col-span-5">
              {/* Direct Fast Service Card */}
              <div className="rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-5 shadow-2xl shadow-black/40 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Atención prioritaria hoy
                  </span>
                  <span className="text-xl font-extrabold text-emerald-400">
                    Bs 89.-
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-extrabold text-white sm:text-xl">
                  Servicio Rápido: Seguridad Bancaria y Defensa ASFI
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  ¿Tu caso es urgente y prefieres hablar directo con un asesor
                  sin llenar el test? Reserva tu cupo ahora mismo.
                </p>

                <ul className="mt-4 space-y-2.5 text-xs text-slate-200">
                  <li className="flex items-start gap-2.5">
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Guía para limpiar permisos riesgosos, accesibilidad/SMS o
                      apps remotas en tu teléfono.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Evaluación de señales de filtración de datos y protocolo
                      preventivo ante tu banco.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Plan práctico para diversificar fondos en entidades
                      reguladas por ASFI y guía de reclamo formal.
                    </span>
                  </li>
                </ul>

                <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-300">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-400">Cupos del día</span>
                    <span className="text-emerald-300">
                      {disponibles} de {totalCupos} disponibles
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{
                        width: `${Math.max(
                          6,
                          Math.min(100, Math.round((disponibles / totalCupos) * 100))
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenDirectFastService}
                  className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Reservar cupo ahora (Bs 89.-)</span>
                </button>

                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Pago seguro por QR Simple · Atención en el día
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Sticky Mobile CTA Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-white">
              Servicio Rápido · Bs 89.-
            </p>
            <p className="text-[11px] text-emerald-300">
              Quedan {disponibles} de {totalCupos} cupos hoy
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenDirectFastService}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:bg-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Reservar cupo</span>
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 pb-24 pt-6 lg:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-400 sm:flex-row sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} Asesor Bancario · Asesoría Financiera
            Independiente. No somos entidad bancaria ni pedimos contraseñas, PIN
            o tokens.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center font-semibold text-slate-200 hover:text-emerald-400 hover:underline"
            >
              Inicio (Créditos)
            </Link>
            <Link
              href="/informacion"
              className="inline-flex min-h-[40px] items-center font-semibold text-slate-200 hover:text-emerald-400 hover:underline"
            >
              Cómo funciona
            </Link>
          </div>
        </div>
      </footer>

      {/* Fast Security Service + QR Payment Modal */}
      <FastSecurityServiceModal
        isOpen={fastModalOpen}
        onClose={() => setFastModalOpen(false)}
        diagnosticInput={diagnosticInput}
        diagnosticResult={diagnosticResult}
        onOpenChatHelp={() => setChatOpen(true)}
        initialCupos={cupos}
      />

      {/* Contextualized Chat Widget */}
      <ChatWidget isOpen={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}
