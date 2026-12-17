'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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
import ChatWidget from '@/components/ChatWidget';

export default function InformacionPage() {
  const router = useRouter();
  const [chatOpen, setChatOpen] = useState(false);
  const [quickCuota, setQuickCuota] = useState('3000');
  const [quickAumento, setQuickAumento] = useState('300');

  const handleQuickAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    const cuotaVal = Math.max(200, Number(quickCuota.replace(/\D/g, '')) || 3000);
    const aumentoVal = Math.max(0, Number(quickAumento.replace(/\D/g, '')) || 0);
    router.push(`/analisis?cuota=${cuotaVal}&aumento=${aumentoVal}`);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand/logo-ab-dark.svg"
              alt="Logo Asesor Bancario"
              className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
            />
            <span className="truncate text-base font-extrabold tracking-tight text-slate-900">
              Asesor Bancario
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/admin"
              className="hidden min-h-[44px] items-center rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 sm:inline-flex"
            >
              Panel Admin
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Ir al simulador</span>
            </Link>
          </div>
        </div>

        {/* Compact section jump nav for mobile */}
        <nav
          aria-label="Navegación rápida de secciones"
          className="border-t border-slate-100 bg-slate-50/90 px-4 py-1.5 sm:hidden"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5">
            <a
              href="#dolor-cuota"
              className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 text-center text-xs font-bold text-slate-700 transition hover:bg-white"
            >
              ¿Por qué subió?
            </a>
            <a
              href="#como-verificar"
              className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 text-center text-xs font-bold text-slate-700 transition hover:bg-white"
            >
              Cómo verificar
            </a>
            <a
              href="#ejemplos-cuota"
              className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 text-center text-xs font-bold text-slate-700 transition hover:bg-white"
            >
              Ejemplos
            </a>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* Sección 1: ¿Por qué subió la cuota? */}
        <section
          id="dolor-cuota"
          className="scroll-mt-24 border-b border-slate-200 bg-white py-8 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Lo que viven miles de prestatarios
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                ¿Por qué subió la cuota? Cuando te la suben de golpe, el problema es no saber si es justo
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:mt-3 sm:text-base">
                Un aumento inesperado desordena tu presupuesto familiar o de negocio,
                y muchas veces el banco solo responde con frases vagas mientras tú
                sigues pagando por miedo a entrar en mora.
              </p>
            </div>

            <div className="mt-6 grid gap-3.5 sm:mt-10 sm:gap-6 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <Wallet className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900 sm:mt-4 sm:text-lg">
                  Golpe directo a tu presupuesto mensual
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Contabas con un monto fijo cada mes y de pronto te cobran Bs 200,
                  Bs 500 o más adicionales, quitándote liquidez para tu hogar o tu negocio.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900 sm:mt-4 sm:text-lg">
                  Explicaciones técnicas que no aclaran nada
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Te dicen &ldquo;subió la TRE&rdquo;, &ldquo;se actualizó el seguro&rdquo; o &ldquo;es automático del sistema&rdquo;,
                  pero nunca te muestran el cálculo exacto ni la base con la que subieron tu cuota.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-200 text-slate-800">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900 sm:mt-4 sm:text-lg">
                  Miedo a reclamar o caer en mora
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Por temor a intereses penales o a dañar tu historial crediticio,
                  terminas pagando sin saber si el cobro tiene respaldo o si podías exigir una corrección.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Sección 2: Cómo verificar */}
        <section id="como-verificar" className="scroll-mt-24 bg-slate-50 py-10 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                <FileSearch className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Guía práctica de verificación
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                ¿Cómo saber si la subida de tu cuota es correcta o no?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:mt-3 sm:text-base">
                Antes de aceptar el nuevo monto, revisa estos 4 puntos clave para
                detectar si el banco aplicó bien las condiciones de tu crédito.
              </p>
            </div>

            <div className="mt-6 grid gap-3.5 sm:mt-10 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    Paso 1
                  </span>
                  <FileSearch className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900 sm:mt-3">
                  Compara tu plan de pagos
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Revisa tu plan de pagos original contra tu última boleta: identifica
                  si subió el <strong>interés</strong>, el <strong>capital</strong> o algún <strong>cargo extra</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    Paso 2
                  </span>
                  <Percent className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900 sm:mt-3">
                  Revisa la TRE vigente (BCB)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Si tu crédito tiene tasa variable, el ajuste debe coincidir con la
                  Tasa de Referencia (TRE) publicada por el BCB y la periodicidad de tu contrato.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    Paso 3
                  </span>
                  <ShieldCheck className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900 sm:mt-3">
                  Controla seguro y comisiones
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Muchas subidas vienen por un incremento en el seguro de desgravamen
                  o seguros adicionales que no fueron informados correctamente.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    Paso 4
                  </span>
                  <Calculator className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900 sm:mt-3">
                  Valida el cálculo real
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                  Ingresa tu cuota anterior y el aumento en nuestro simulador para
                  estimar al instante si el ajuste cuadra o requiere revisión.
                </p>
              </div>
            </div>

            {/* Bloque comparativo: Señal de alerta vs Cuándo sí puede ser correcto */}
            <div className="mt-6 grid gap-4 sm:mt-10 sm:gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 sm:p-6">
                <div className="flex items-center gap-2 text-rose-800">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
                  <h3 className="text-base font-extrabold sm:text-lg">
                    Señales de alerta (revisar o reclamar)
                  </h3>
                </div>
                <ul className="mt-3 space-y-2.5 text-sm text-rose-950/90 sm:mt-4">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                    <span>
                      Tu crédito era de <strong>tasa fija</strong> o vivienda social con tope regulado y aun así subió la cuota.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                    <span>
                      La cuota subió mucho más de lo que varió la TRE oficial del BCB en ese periodo.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                    <span>
                      Aparecieron cobros de seguros o comisiones nuevas que no autorizaste ni te notificaron.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-6">
                <div className="flex items-center gap-2 text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <h3 className="text-base font-extrabold sm:text-lg">
                    Cuándo sí puede ser un ajuste correcto
                  </h3>
                </div>
                <ul className="mt-3 space-y-2.5 text-sm text-emerald-950/90 sm:mt-4">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>
                      Tu contrato establece <strong>tasa variable (tasa base + TRE)</strong> y ya venció el periodo de tasa fija inicial.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>
                      El incremento corresponde exactamente a la variación de la TRE publicada y al saldo pendiente.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>
                      Incluso si el cálculo es legal, puedes evaluar una <strong>reprogramación</strong> para aliviar tu cuota mensual.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            {/* CTA + Quick mobile-optimized diagnostic form */}
            <div className="mt-8 rounded-2xl bg-slate-900 p-5 text-white sm:mt-10 sm:p-8">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-xl">
                  <h3 className="text-lg font-extrabold sm:text-xl">
                    ¿Quieres salir de dudas con los números de tu crédito?
                  </h3>
                  <p className="mt-1 text-sm text-slate-300">
                    Calcula al instante si tu aumento supera el margen habitual o conversa con nuestro asistente.
                  </p>
                </div>

                <form
                  onSubmit={handleQuickAnalyze}
                  className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-xl"
                >
                  <div>
                    <label
                      htmlFor="info-quick-cuota"
                      className="mb-1 block text-xs font-bold text-slate-300"
                    >
                      Cuota anterior (Bs.)
                    </label>
                    <input
                      id="info-quick-cuota"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      enterKeyHint="next"
                      required
                      value={quickCuota}
                      onChange={(e) => setQuickCuota(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="Ej. 3000"
                      className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-base font-semibold text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none sm:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="info-quick-aumento"
                      className="mb-1 block text-xs font-bold text-slate-300"
                    >
                      Subida mensual (Bs.)
                    </label>
                    <input
                      id="info-quick-aumento"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      enterKeyHint="go"
                      required
                      value={quickAumento}
                      onChange={(e) => setQuickAumento(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="Ej. 300"
                      className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-base font-semibold text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none sm:text-sm"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.99]"
                    >
                      <span>Ver mi análisis</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                  </div>
                </form>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-800 pt-4 sm:flex-row sm:items-center">
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 sm:w-auto"
                >
                  <Calculator className="h-4 w-4 text-emerald-400" />
                  <span>Abrir simulador completo</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-700 active:scale-[0.99] sm:w-auto"
                >
                  <MessageSquare className="h-4 w-4 text-emerald-400" />
                  <span>Hablar con un asesor</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Sección 3: Ejemplos reales */}
        <section
          id="ejemplos-cuota"
          className="scroll-mt-24 border-t border-slate-200 bg-white py-10 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                <Calculator className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Casos de ejemplo reales
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Ejemplos de cómo se resuelve un aumento o se logra bajar la cuota
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:mt-3 sm:text-base">
                Según tu tipo de crédito y lo que detectemos en tu plan de pagos,
                la solución puede ser un reclamo por cobro excesivo o una
                reprogramación para aliviar tu cuota mensual.
              </p>
            </div>

            <div className="mt-6 grid gap-4 sm:mt-10 sm:gap-6 lg:grid-cols-3">
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                <div>
                  <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                    Ejemplo 1 · Reclamo TRE + Seguro
                  </span>
                  <h3 className="mt-2.5 text-base font-extrabold text-slate-900 sm:mt-3 sm:text-lg">
                    Crédito de Vivienda con subida sorpresa
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                    La cuota pasó de <strong>3.200 Bs.</strong> a{' '}
                    <strong>3.620 Bs.</strong> (+420 Bs./mes). Al revisar la TRE
                    oficial del BCB y el seguro de desgravamen, el ajuste máximo
                    justificado era de ~140 Bs.
                  </p>
                </div>
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 sm:mt-5">
                  <p className="font-bold text-emerald-800">Solución aplicada:</p>
                  <p className="mt-1">
                    Punto de Reclamo formal ante el banco para corregir exceso de
                    <strong> ~280 Bs./mes</strong> (3.360 Bs./año).
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                <div>
                  <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
                    Ejemplo 2 · Reprogramación
                  </span>
                  <h3 className="mt-2.5 text-base font-extrabold text-slate-900 sm:mt-3 sm:text-lg">
                    Crédito PyME o Consumo que ahoga el flujo
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                    La cuota subió de <strong>4.500 Bs.</strong> a{' '}
                    <strong>4.880 Bs.</strong> (+380 Bs./mes) y aunque el ajuste
                    estaba dentro de contrato, el cliente necesitaba bajar su carga
                    mensual para no caer en mora.
                  </p>
                </div>
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 sm:mt-5">
                  <p className="font-bold text-emerald-800">Solución aplicada:</p>
                  <p className="mt-1">
                    Reprogramación de plazo + depuración de seguros accesorios,
                    bajando la cuota a <strong>~3.950 Bs./mes</strong>.
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                <div>
                  <span className="inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-rose-800">
                    Ejemplo 3 · Cobro indebido
                  </span>
                  <h3 className="mt-2.5 text-base font-extrabold text-slate-900 sm:mt-3 sm:text-lg">
                    Tasa fija o seguro adicional no autorizado
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:mt-2">
                    Cuota de <strong>1.800 Bs.</strong> subió a{' '}
                    <strong>1.990 Bs.</strong> (+190 Bs./mes) por un seguro
                    adicional y comisión administrativa cargados sin consentimiento
                    en un crédito con tasa regulada.
                  </p>
                </div>
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 sm:mt-5">
                  <p className="font-bold text-emerald-800">Solución aplicada:</p>
                  <p className="mt-1">
                    Solicitud de baja de seguro accesorio y devolución/ajuste ante
                    el banco y ASFI, volviendo a <strong>~1.800 Bs./mes</strong>.
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center text-xs text-slate-500 sm:mt-6">
              * Ejemplos referenciales ilustrativos basados en escenarios frecuentes. El resultado exacto depende de tu contrato y plan de pagos.
            </p>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white pb-24 pt-6 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-slate-500 sm:flex-row sm:gap-4 sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} Asesor Bancario · Asesoría Financiera Independiente.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:underline">
              Ir al simulador
            </Link>
            <Link href="/admin" className="inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:underline">
              Panel Admin &amp; Validación QR
            </Link>
          </div>
        </div>
      </footer>

      <ChatWidget isOpen={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}
