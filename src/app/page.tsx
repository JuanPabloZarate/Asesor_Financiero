'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  MessageSquare,
  Percent,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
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
            <a href="#dolor-cuota" className="hover:text-slate-900">
              ¿Por qué subió?
            </a>
            <a href="#como-verificar" className="hover:text-slate-900">
              Cómo verificar
            </a>
            <a href="#ejemplos-cuota" className="hover:text-slate-900">
              Ejemplos reales
            </a>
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
              ¿Te subieron la cuota de tu crédito?{' '}
              <span className="text-emerald-400">
                Verifica en 60 segundos
              </span>{' '}
              si el aumento es correcto o te están cobrando de más
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              Si tu cuota subió de un mes a otro sin una explicación clara, no la
              pagues a ciegas. Revisamos tu caso en Bolivia para saber si el
              ajuste es válido, si aplica{' '}
              <strong className="text-white">reclamo formal ante tu banco / ASFI</strong>{' '}
              o una{' '}
              <strong className="text-white">reprogramación para bajar tu cuota</strong>.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-300">
              <a
                href="#dolor-cuota"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <span>¿Por qué pasa esto?</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />
              </a>
              <a
                href="#como-verificar"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <span>Cómo ver si es correcto</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <FreeDiagnostic onStartExpressChat={handleStartExpressRequest} />
          </div>
        </div>
      </section>

      {/* Sección 2: El dolor del cliente */}
      <section
        id="dolor-cuota"
        className="border-b border-slate-200 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Lo que viven miles de prestatarios en Bolivia
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Cuando te suben la cuota de golpe, el problema no es solo pagar más: es no saber si es justo
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Un aumento inesperado desordena tu presupuesto familiar o de negocio,
              y muchas veces el banco solo responde con frases vagas mientras tú
              sigues pagando por miedo a entrar en mora.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Golpe directo a tu presupuesto mensual
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Contabas con un monto fijo cada mes y de pronto te cobran Bs 200,
                Bs 500 o más adicionales, quitándote liquidez para tu hogar o tu negocio.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <HelpCircle className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Explicaciones técnicas que no aclaran nada
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Te dicen &ldquo;subió la TRE&rdquo;, &ldquo;se actualizó el seguro&rdquo; o &ldquo;es automático del sistema&rdquo;,
                pero nunca te muestran el cálculo exacto ni la base con la que subieron tu cuota.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-200 text-slate-800">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Miedo a reclamar o caer en mora
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Por temor a intereses penales o a dañar tu historial crediticio,
                terminas pagando sin saber si el cobro tiene respaldo o si podías exigir una corrección.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Sección 3: Cómo ver si el aumento es correcto o no */}
      <section id="como-verificar" className="bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
              <FileSearch className="h-3.5 w-3.5 text-emerald-600" />
              Guía práctica de verificación
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              ¿Cómo saber si la subida de tu cuota es correcta o no?
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Antes de aceptar el nuevo monto, revisa estos 4 puntos clave para
              detectar si el banco aplicó bien las condiciones de tu crédito.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  Paso 1
                </span>
                <FileSearch className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">
                Compara tu plan de pagos
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Revisa tu plan de pagos original contra tu última boleta: identifica
                si subió el <strong>interés</strong>, el <strong>capital</strong> o algún <strong>cargo extra</strong>.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  Paso 2
                </span>
                <Percent className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">
                Revisa la TRE vigente (BCB)
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Si tu crédito tiene tasa variable, el ajuste debe coincidir con la
                Tasa de Referencia (TRE) publicada por el BCB y la periodicidad de tu contrato.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  Paso 3
                </span>
                <ShieldCheck className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">
                Controla seguro y comisiones
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Muchas subidas vienen por un incremento en el seguro de desgravamen
                o seguros adicionales que no fueron informados correctamente.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  Paso 4
                </span>
                <Calculator className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">
                Valida el cálculo real
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Ingresa tu cuota anterior, tu cuota actual y tu saldo en nuestro
                simulador para estimar si el aumento cuadra o requiere revisión.
              </p>
            </div>
          </div>

          {/* Bloque comparativo: Señal de alerta vs Cuándo sí puede ser correcto */}
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6">
              <div className="flex items-center gap-2 text-rose-800">
                <AlertTriangle className="h-5 w-5 text-rose-600" />
                <h3 className="text-lg font-extrabold">
                  Señales de alerta (revisar o reclamar)
                </h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-rose-950/90">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                  <span>
                    Tu crédito era de <strong>tasa fija</strong> o vivienda social con tope regulado y aun así subió la cuota.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                  <span>
                    La cuota subió mucho más de lo que varió la TRE oficial del BCB en ese periodo.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                  <span>
                    Aparecieron cobros de seguros o comisiones nuevas que no autorizaste ni te notificaron.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
              <div className="flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h3 className="text-lg font-extrabold">
                  Cuándo sí puede ser un ajuste correcto
                </h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-emerald-950/90">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  <span>
                    Tu contrato establece <strong>tasa variable (tasa base + TRE)</strong> y ya venció el periodo de tasa fija inicial.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  <span>
                    El incremento corresponde exactamente a la variación de la TRE publicada y al saldo pendiente.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  <span>
                    Incluso si el cálculo es legal, puedes evaluar una <strong>reprogramación</strong> para aliviar tu cuota mensual.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* CTA final de sección */}
          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl bg-slate-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div>
              <h3 className="text-lg font-extrabold sm:text-xl">
                ¿Quieres salir de dudas con los números de tu crédito?
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Haz el diagnóstico gratuito en 60 segundos o conversa con nuestro asistente para revisar tu caso.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#diagnostico-gratis"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400"
              >
                <Calculator className="h-4 w-4" />
                <span>Verificar mi cuota gratis</span>
              </a>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-700"
              >
                <MessageSquare className="h-4 w-4 text-emerald-400" />
                <span>Hablar con un asesor</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Sección 4: Ejemplos de cambio o reducción de cuota */}
      <section
        id="ejemplos-cuota"
        className="border-t border-slate-200 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
              <Calculator className="h-3.5 w-3.5 text-emerald-600" />
              Casos de ejemplo en Bolivia
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Ejemplos de cómo se resuelve un aumento o se logra bajar la cuota
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Según tu tipo de crédito y lo que detectemos en tu plan de pagos,
              la solución puede ser un reclamo por cobro excesivo o una
              reprogramación para aliviar tu cuota mensual.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div>
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                  Ejemplo 1 · Reclamo TRE + Seguro
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Crédito de Vivienda con subida sorpresa
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  La cuota pasó de <strong>3.200 Bs.</strong> a{' '}
                  <strong>3.620 Bs.</strong> (+420 Bs./mes). Al revisar la TRE
                  oficial del BCB y el seguro de desgravamen, el ajuste máximo
                  justificado era de ~140 Bs.
                </p>
              </div>
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                <p className="font-bold text-emerald-800">Solución aplicada:</p>
                <p className="mt-1">
                  Punto de Reclamo formal ante el banco para corregir exceso de
                  <strong> ~280 Bs./mes</strong> (3.360 Bs./año).
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div>
                <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
                  Ejemplo 2 · Reprogramación
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Crédito PyME o Consumo que ahoga el flujo
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  La cuota subió de <strong>4.500 Bs.</strong> a{' '}
                  <strong>4.880 Bs.</strong> (+380 Bs./mes) y aunque el ajuste
                  estaba dentro de contrato, el cliente necesitaba bajar su carga
                  mensual para no caer en mora.
                </p>
              </div>
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                <p className="font-bold text-emerald-800">Solución aplicada:</p>
                <p className="mt-1">
                  Reprogramación de plazo + depuración de seguros accesorios,
                  bajando la cuota a <strong>~3.950 Bs./mes</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div>
                <span className="inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-rose-800">
                  Ejemplo 3 · Cobro indebido
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Tasa fija o seguro adicional no autorizado
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Cuota de <strong>1.800 Bs.</strong> subió a{' '}
                  <strong>1.990 Bs.</strong> (+190 Bs./mes) por un seguro
                  adicional y comisión administrativa cargados sin consentimiento
                  en un crédito con tasa regulada.
                </p>
              </div>
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                <p className="font-bold text-emerald-800">Solución aplicada:</p>
                <p className="mt-1">
                  Solicitud de baja de seguro accesorio y devolución/ajuste ante
                  el banco y ASFI, volviendo a <strong>~1.800 Bs./mes</strong>.
                </p>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            * Ejemplos referenciales ilustrativos basados en escenarios frecuentes en Bolivia. El resultado exacto depende de tu contrato y plan de pagos.
          </p>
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
