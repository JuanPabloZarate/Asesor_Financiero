'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import FreeDiagnostic from '@/components/FreeDiagnostic';
import ChatWidget, { type DiagnosticPayload } from '@/components/ChatWidget';
import ExpressRequestModal from '@/components/ExpressRequestModal';
import HeroAmbientBg from '@/components/HeroAmbientBg';
import type { DiagnosticInput, DiagnosticResult } from '@/types';

export default function HomePage() {
  const [chatOpen, setChatOpen] = useState(false);
  const [expressModalOpen, setExpressModalOpen] = useState(false);
  const [diagnosticPayload, setDiagnosticPayload] =
    useState<DiagnosticPayload | null>(null);

  const handleStartExpressRequest = (
    input: DiagnosticInput,
    result: DiagnosticResult
  ) => {
    setDiagnosticPayload({
      input,
      result,
      requestId: Date.now(),
      startNewConversation: true,
    });
    setExpressModalOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/brand/logo-ab-dark.svg"
              alt="Logo Asesor Bancario"
              className="h-9 w-9 rounded-xl shadow-sm"
            />
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              Asesor Bancario
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/informacion"
              className="text-sm font-semibold text-slate-600 transition hover:text-slate-900"
            >
              Cómo funciona
            </Link>
            <Link
              href="/admin"
              className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 sm:inline-flex"
            >
              Panel Admin
            </Link>
          </div>
        </div>
      </header>

      {/* Action-only Hero Section */}
      <main className="relative flex-1 overflow-hidden bg-slate-950 pb-24 pt-10 text-white sm:pb-28 sm:pt-14">
        <HeroAmbientBg />
        <div className="relative mx-auto grid max-w-6xl items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 lg:pt-8">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Asesoría y Defensa de Créditos</span>
            </div>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[42px]">
              ¿Te subieron la cuota de tu crédito?{' '}
              <span className="text-emerald-400">
                Verifica al instante
              </span>{' '}
              si el aumento es correcto o te están cobrando de más
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              Si tu cuota subió de un mes a otro sin una explicación clara, no la
              pagues a ciegas. Revisamos tu caso para saber si el ajuste es
              válido, si aplica{' '}
              <strong className="text-white">reclamo formal ante tu banco / ASFI</strong>{' '}
              o una{' '}
              <strong className="text-white">reprogramación para bajar tu cuota</strong>.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-300">
              <Link
                href="/informacion#dolor-cuota"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <span>¿Por qué pasa esto?</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />
              </Link>
              <Link
                href="/informacion#como-verificar"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <span>Cómo ver si es correcto</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <FreeDiagnostic onStartExpressChat={handleStartExpressRequest} />
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white pb-24 pt-8 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} Asesor Bancario · Asesoría Financiera Independiente.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/informacion" className="font-semibold text-slate-700 hover:underline">
              Cómo funciona
            </Link>
            <Link href="/admin" className="font-semibold text-slate-700 hover:underline">
              Panel Admin &amp; Validación QR
            </Link>
          </div>
        </div>
      </footer>

      {/* Single-step Express Advisory + QR Payment Modal */}
      <ExpressRequestModal
        isOpen={expressModalOpen}
        onClose={() => setExpressModalOpen(false)}
        diagnosticInput={diagnosticPayload?.input ?? null}
        diagnosticResult={diagnosticPayload?.result ?? null}
        onOpenChatHelp={() => setChatOpen(true)}
      />

      {/* Hybrid AI Sales & Advisory Chat Widget */}
      <ChatWidget
        isOpen={chatOpen}
        onOpenChange={setChatOpen}
        diagnosticPayload={diagnosticPayload}
      />
    </div>
  );
}
