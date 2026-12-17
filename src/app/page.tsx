'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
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
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-slate-50 text-slate-900">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5">
            <img
              src="/brand/logo-ab-dark.svg"
              alt="Logo Asesor Bancario"
              className="h-8 w-8 rounded-xl shadow-sm sm:h-9 sm:w-9"
            />
            <span className="text-[15px] font-extrabold tracking-tight text-slate-900 sm:text-base">
              Asesor Bancario
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/seguridad-dinero"
              className="inline-flex min-h-[44px] items-center rounded-xl px-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 hover:text-emerald-800"
            >
              Seguridad bancaria
            </Link>
            <Link
              href="/informacion"
              className="inline-flex min-h-[44px] items-center rounded-xl px-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Cómo funciona
            </Link>
          </div>
        </div>
      </header>

      {/* Action-only Hero Section */}
      <main className="relative flex-1 overflow-hidden bg-slate-950 pb-16 pt-6 text-white sm:pb-24 sm:pt-12 lg:pb-28 lg:pt-14">
        <HeroAmbientBg />
        <div className="relative mx-auto grid max-w-6xl items-start gap-6 px-4 sm:gap-8 sm:px-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 lg:pt-8">
            <div className="mb-3.5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300 sm:mb-4 sm:px-3.5 sm:py-1.5 sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400 sm:h-4 sm:w-4" />
              <span>Asesoría y Defensa de Créditos</span>
            </div>

            <h1 className="text-[26px] font-extrabold leading-[1.18] tracking-tight text-white sm:text-4xl lg:text-[42px]">
              ¿Te subieron la cuota de tu crédito?{' '}
              <span className="text-emerald-400">
                Verifica al instante
              </span>{' '}
              si el aumento es correcto o te están cobrando de más
            </h1>

            <p className="mt-3 text-[15px] leading-relaxed text-slate-300 sm:mt-4 sm:text-lg">
              Si tu cuota subió de un mes a otro sin una explicación clara, no la
              pagues a ciegas. Revisamos tu caso para saber si el ajuste es
              válido, si aplica{' '}
              <strong className="text-white">reclamo formal ante tu banco / ASFI</strong>{' '}
              o una{' '}
              <strong className="text-white">reprogramación para bajar tu cuota</strong>.
            </p>
          </div>

          <div className="lg:col-span-6">
            <FreeDiagnostic onStartExpressChat={handleStartExpressRequest} />
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white pb-24 pt-6 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:gap-4 sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} Asesor Bancario · Asesoría Financiera Independiente.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/seguridad-dinero"
              className="inline-flex min-h-[40px] items-center font-semibold text-emerald-700 hover:underline"
            >
              Seguridad de tu dinero
            </Link>
            <Link
              href="/informacion"
              className="inline-flex min-h-[40px] items-center font-semibold text-slate-700 hover:underline"
            >
              Cómo funciona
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
