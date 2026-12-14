'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, MessageSquare } from 'lucide-react';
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
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/logo-ca-dark.svg"
              alt="Logo Crédito Asesor"
              className="h-9 w-9 rounded-xl shadow-sm"
            />
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                Crédito Asesor
              </span>
              <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                Bolivia
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
            <a href="#diagnostico-gratis" className="hover:text-slate-900">
              Simulador Gratis
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin"
              className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 sm:inline-flex"
            >
              Panel Admin
            </Link>
            <a
              href="#diagnostico-gratis"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-slate-800 sm:text-sm"
            >
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              <span>Mi nueva cuota</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex-1 overflow-hidden bg-slate-950 pb-20 pt-10 text-white sm:pb-24 sm:pt-14">
        <HeroAmbientBg />
        <div className="relative mx-auto grid max-w-6xl items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 lg:pt-8">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Asesoría y Defensa de Créditos en Bolivia</span>
            </div>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[42px]">
              ¿Subió la cuota de tu crédito?{' '}
              <span className="text-emerald-400">
                Descubre en 60 segundos
              </span>{' '}
              cuánto puedes bajarla o si aplica reclamo
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              Analizamos cambios de cuota en cualquier crédito en Bolivia, evaluamos{' '}
              <strong className="text-white">reprogramación para bajar tu cuota</strong> o{' '}
              <strong className="text-white">reclamo formal ante tu banco / ASFI</strong>, e incluimos verificación sencilla de tu seguro.
            </p>
          </div>

          <div className="lg:col-span-6">
            <FreeDiagnostic onStartExpressChat={handleStartExpressRequest} />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white pb-20 pt-8 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} Crédito Asesor Bolivia · Asesoría Financiera Independiente.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/admin" className="font-semibold text-slate-700 hover:underline">
              Panel Admin & Validación QR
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
