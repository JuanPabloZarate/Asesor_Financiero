'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Landmark,
  Lock,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import HeroAmbientBg from '@/components/HeroAmbientBg';
import ChatWidget from '@/components/ChatWidget';
import CourseRegistrationCard, {
  type CourseCuposState,
  type CoursePlanSlug,
} from '@/components/CourseRegistrationCard';

const COURSE_TARGET_MS = new Date('2026-12-18T19:00:00-04:00').getTime();

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ended: boolean;
}

function getCountdownParts(nowMs: number): CountdownParts {
  const diff = COURSE_TARGET_MS - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, ended: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

const DECEMBER_THREATS = [
  {
    number: '01',
    icon: Landmark,
    title: 'Intermitencia bancaria y débitos duplicados o retenidos',
    description:
      'En quincena y pagos de aguinaldo, los picos de tráfico generan transferencias QR colgadas, cobros dobles y saldos retenidos. Aprende a distinguir una falla temporal de un movimiento fraudulento y cuándo exigir reversión.',
    action: 'Qué hacer: captura el comprobante, hora exacta y código de transacción sin reintentar 5 veces seguidas.',
  },
  {
    number: '02',
    icon: Smartphone,
    title: 'Apps de acceso remoto y permisos de accesibilidad',
    description:
      'Estafadores convencen a víctimas de instalar herramientas de soporte remoto o apps fuera de tienda con permisos para leer pantalla, SMS y notificaciones bancarias en segundo plano.',
    action: 'Qué hacer: audita Ajustes > Accesibilidad y Administrador de dispositivos antes de abrir tu banca móvil.',
  },
  {
    number: '03',
    icon: MessageSquareWarning,
    title: 'Phishing navideño por SMS y WhatsApp suplantando bancos',
    description:
      'Mensajes urgentes sobre "bonos de fin de año", "bloqueo preventivo de cuenta" o "actualización de token" con enlaces clonados que capturan credenciales en segundos.',
    action: 'Qué hacer: ningún banco en Bolivia valida cuentas por enlaces en SMS o WhatsApp; verifica siempre desde la app oficial.',
  },
  {
    number: '04',
    icon: ShieldAlert,
    title: 'Filtración de datos e ingeniería social dirigida',
    description:
      'Llamadas donde ya saben tu nombre, CI o últimos dígitos de tarjeta para ganar tu confianza y pedirte el código OTP bajo presión psicológica.',
    action: 'Qué hacer: corta la llamada al instante y comunícate tú al número oficial del reverso de tu tarjeta.',
  },
  {
    number: '05',
    icon: Camera,
    title: 'Checklist de evidencia que debes capturar antes de reclamar',
    description:
      'La mayoría de reclamos se pierden por falta de respaldo cronológico. Necesitas capturas con fecha/hora, extracto, registro de llamadas/SMS y constancia de ingreso en Punto de Reclamo.',
    action: 'Qué hacer: arma tu carpeta de evidencia en los primeros 30 minutos para respaldar tu caso ante el Banco y la ASFI.',
  },
];

const COURSE_MODULES = [
  {
    module: 'Módulo 1 · Hora 1',
    title: 'Identificación de vulnerabilidades en tu celular y app bancaria',
    points: [
      'Auditoría guiada paso a paso en Android e iOS: permisos de accesibilidad, lectura de SMS y apps con acceso remoto.',
      'Cómo detectar señales de clonación, enlaces maliciosos y filtración de datos personales.',
      'Configuración práctica de alertas, límites diarios de transferencia y resguardo de cuentas.',
    ],
  },
  {
    module: 'Módulo 2 · Hora 2',
    title: 'Protocolo ante intermitencias, transferencias retenidas y débitos no reconocidos',
    points: [
      'Diferencia operativa entre intermitencia de red/QR en fechas pico y fraude consumado.',
      'Protocolo de primeros 15 minutos: bloqueo preventivo, preservación de pruebas y qué NO hacer para no invalidar tu reclamo.',
      'Checklist exacto de capturas, extractos y trazabilidad que exige el sistema financiero.',
    ],
  },
  {
    module: 'Módulo 3 · Hora 3',
    title: 'Reclamo formal ante tu Banco y escalamiento ante la ASFI',
    points: [
      'Cómo presentar correctamente tu reclamo en el Punto de Reclamo del banco y exigir número de caso.',
      'Plazos legales de respuesta en Bolivia y cómo redactar la carta de sustento sin vacíos técnicos.',
      'Cuándo y cómo escalar tu expediente ante la ASFI si el banco rechaza o demora tu devolución.',
    ],
  },
];

export default function SeguridadDineroPage() {
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<CoursePlanSlug>(
    'curso-seguridad-bancaria'
  );
  const [cupos, setCupos] = useState<CourseCuposState | null>(null);
  const [countdown, setCountdown] = useState<CountdownParts | null>(null);

  useEffect(() => {
    setCountdown(getCountdownParts(Date.now()));
    const interval = setInterval(() => {
      setCountdown(getCountdownParts(Date.now()));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchCupos = async () => {
      try {
        const res = await fetch('/api/cupos?slug=curso-seguridad-bancaria', {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as CourseCuposState;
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

  const totalCupos = cupos?.totalCupos ?? 50;
  const disponibles = cupos?.disponibles ?? 50;
  const usados = cupos?.usados ?? Math.max(0, totalCupos - disponibles);
  const freeRemaining = cupos?.freeRemaining ?? 1;
  const halfOffRemaining = cupos?.halfOffRemaining ?? 5;
  const currentTier = cupos?.currentTier ?? 'free';
  const currentPriceBs = cupos?.currentPriceBs ?? 0;

  const progressPercent = Math.min(
    100,
    Math.max(4, Math.round((usados / Math.max(1, totalCupos)) * 100))
  );

  const handleChoosePlan = (plan: CoursePlanSlug) => {
    setSelectedPlan(plan);
    const el = document.getElementById('registro-curso');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const getHeaderCtaLabel = () => {
    if (currentTier === 'free') return '1.º cupo GRATIS';
    if (currentTier === 'half_off') return 'Cupo 50% OFF (Bs 44.50)';
    if (currentTier === 'full') return 'Asesoría 1 a 1 (Bs 189.-)';
    return 'Reservar cupo (Bs 89.-)';
  };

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
            <a
              href="#registro-curso"
              onClick={() =>
                setSelectedPlan(
                  currentTier === 'full'
                    ? 'asesoria-completa-asfi'
                    : 'curso-seguridad-bancaria'
                )
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-emerald-400 sm:text-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{getHeaderCtaLabel()}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden pb-28 sm:pb-24">
        {/* HERO SECTION */}
        <section className="relative pb-14 pt-8 sm:pb-20 sm:pt-12 lg:pt-14">
          <HeroAmbientBg />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Column: Alert + Value Prop + Live Countdown + Tiered Cupos Bar */}
              <div className="lg:col-span-6">
                <div className="mb-4 inline-flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-300 sm:text-xs">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    Alerta Fraudes Bancarios · Diciembre 2026 · Bolivia
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300 sm:text-xs">
                    <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                    Viernes 18/12 · 7:00 PM
                  </span>
                </div>

                <h1 className="text-[28px] font-extrabold leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[44px]">
                  Protege tu dinero antes de Navidad:{' '}
                  <span className="text-emerald-400">
                    Curso en Vivo de 3 Horas
                  </span>{' '}
                  contra fraudes e intermitencia bancaria
                </h1>

                <p className="mt-4 text-[15px] leading-relaxed text-slate-300 sm:text-lg">
                  Este diciembre se dispararon los reclamos por{' '}
                  <strong className="text-white">
                    intermitencia bancaria, débitos duplicados, phishing por
                    SMS/WhatsApp y apps de acceso remoto
                  </strong>
                  . En 3 horas prácticas este{' '}
                  <strong className="text-emerald-300">
                    Viernes 18 de diciembre a las 7:00 PM
                  </strong>{' '}
                  aprenderás a blindar tu celular, capturar evidencia válida y
                  reclamar formalmente ante tu Banco y la ASFI.
                </p>

                {/* Live Countdown to Friday 18/12 19:00 Bolivia (UTC-4) */}
                <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-lg">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                      <Clock className="h-4 w-4 text-emerald-400" />
                      El curso en vivo comienza en:
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      Hora Bolivia (UTC-4)
                    </span>
                  </div>

                  {countdown?.ended ? (
                    <p className="mt-3 text-sm font-extrabold text-emerald-300">
                      ¡La sesión del Viernes 18/12 (7:00 PM) está en curso o
                      iniciando ahora!
                    </p>
                  ) : (
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      {[
                        {
                          label: 'Días',
                          value: countdown ? pad2(countdown.days) : '--',
                        },
                        {
                          label: 'Horas',
                          value: countdown ? pad2(countdown.hours) : '--',
                        },
                        {
                          label: 'Min',
                          value: countdown ? pad2(countdown.minutes) : '--',
                        },
                        {
                          label: 'Seg',
                          value: countdown ? pad2(countdown.seconds) : '--',
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-xl border border-slate-800 bg-slate-950/90 px-2 py-2.5"
                        >
                          <p className="text-xl font-extrabold tabular-nums text-white sm:text-2xl">
                            {item.value}
                          </p>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {item.label}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Tiered Cupos Bar */}
                <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-slate-900/90 p-4 shadow-lg">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-white">
                      <Users className="h-4 w-4 text-emerald-400" />
                      Cupos por tramos en vivo
                    </span>
                    <span className="font-bold text-emerald-300">
                      Quedan {disponibles} de {totalCupos} lugares
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-emerald-500 transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  {/* 3 Tier Pills */}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        currentTier === 'free'
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/70 text-slate-400'
                      }`}
                    >
                      <p className="font-extrabold">1.º Cupo GRATIS</p>
                      <p className="text-[11px]">
                        Bs 0.- ·{' '}
                        {freeRemaining > 0
                          ? `${freeRemaining} disponible`
                          : 'Tomado'}
                      </p>
                    </div>

                    <div
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        currentTier === 'half_off'
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/70 text-slate-400'
                      }`}
                    >
                      <p className="font-extrabold">Siguientes 5 · 50% OFF</p>
                      <p className="text-[11px]">
                        Bs 44.50 ·{' '}
                        {halfOffRemaining > 0
                          ? `${halfOffRemaining} disponibles`
                          : 'Agotados'}
                      </p>
                    </div>

                    <div
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        currentTier === 'regular'
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/70 text-slate-400'
                      }`}
                    >
                      <p className="font-extrabold">Cupos regulares</p>
                      <p className="text-[11px]">Bs 89.- · Tarifa normal</p>
                    </div>
                  </div>
                </div>

                {/* Independent Advisory Notice */}
                <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 px-4 py-3 text-xs text-slate-300">
                  <Lock className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <strong className="text-white">
                      Asesoría 100% independiente:
                    </strong>{' '}
                    No somos entidad bancaria ni pedimos contraseñas, PIN,
                    códigos OTP o tokens.
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-300">
                  <a
                    href="#fraudes-diciembre"
                    className="inline-flex items-center gap-1.5 font-bold text-emerald-300 hover:text-emerald-200 hover:underline"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                    <span>Ver fraudes de Diciembre 2026 en Bolivia</span>
                  </a>
                  <a
                    href="#temario-curso"
                    className="inline-flex items-center gap-1.5 font-bold text-slate-300 hover:text-white hover:underline"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Ver temario de 3 horas</span>
                  </a>
                </div>
              </div>

              {/* Right Column: Direct Registration Card (No hidden modal) */}
              <div className="lg:col-span-6">
                <CourseRegistrationCard
                  cupos={cupos}
                  selectedPlan={selectedPlan}
                  onSelectPlan={setSelectedPlan}
                  onCuposUpdated={setCupos}
                  onOpenChatHelp={() => setChatOpen(true)}
                />
              </div>
            </div>
          </div>
        </section>

        {/* VALUE SECTION: FRAUDS OF DECEMBER 2026 IN BOLIVIAN BANKS */}
        <section
          id="fraudes-diciembre"
          className="border-t border-slate-800/80 bg-slate-900/40 py-14 sm:py-18"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                Guía de Alerta · Diciembre 2026
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                5 riesgos reales que están afectando a clientes de bancos en
                Bolivia este diciembre
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
                Antes de que llegue el fin de semana pico de compras y pagos,
                revisa estas señales accionables. En el curso en vivo las
                trabajamos paso a paso con ejemplos reales.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {DECEMBER_THREATS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.number}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950/90 p-5 shadow-lg transition hover:border-emerald-500/40"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="text-xs font-extrabold tracking-widest text-slate-500">
                          #{item.number}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-extrabold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs font-medium leading-relaxed text-emerald-200">
                      {item.action}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SYLLABUS SECTION: 3-HOUR LIVE COURSE */}
        <section
          id="temario-curso"
          className="border-t border-slate-800/80 py-14 sm:py-18"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <BookOpen className="h-3.5 w-3.5" />
                  Temario completo · Viernes 18/12 · 7:00 PM
                </span>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  ¿Qué aprenderás en las 3 horas en vivo?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleChoosePlan('curso-seguridad-bancaria')}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 sm:text-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Inscribirme al curso</span>
              </button>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {COURSE_MODULES.map((mod) => (
                <div
                  key={mod.module}
                  className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl"
                >
                  <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                    {mod.module}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold text-white">
                    {mod.title}
                  </h3>
                  <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {mod.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PLANS COMPARISON SECTION */}
        <section
          id="comparativa-planes"
          className="border-t border-slate-800/80 bg-slate-900/40 py-14 sm:py-18"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Elige el nivel de acompañamiento que necesitas
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Curso en Vivo vs. Asesoría Completa 1 a 1
              </h2>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-300">
                Si quieres aprender a protegerte y manejar reclamos por tu cuenta,
                elige el curso. Si ya tienes un débito retenido, fraude o
                reclamo urgente, elige la Asesoría Completa 1 a 1.
              </p>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {/* Plan 1: Curso en Vivo 3 Horas */}
              <div className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-950/90 p-6 shadow-xl">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-800 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Formación práctica en vivo
                    </span>
                    <span className="text-xs font-bold text-slate-400">
                      Viernes 18/12 · 7 PM
                    </span>
                  </div>

                  <h3 className="mt-4 text-xl font-extrabold text-white">
                    Curso en Vivo de 3 Horas
                  </h3>
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-emerald-400">
                      {currentTier === 'free'
                        ? 'Bs 0.-'
                        : currentTier === 'half_off'
                        ? 'Bs 44.50'
                        : 'Bs 89.-'}
                    </span>
                    <span className="text-xs text-slate-400">
                      1.º Gratis · 5 cupos Bs 44.50 · Regular Bs 89.-
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Acceso completo a las 3 horas en vivo este Viernes 18/12.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Auditoría guiada de celular, permisos y banca móvil.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Protocolo ante intermitencias y checklist de evidencia ASFI.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Sesión abierta de preguntas y respuestas al final.</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleChoosePlan('curso-seguridad-bancaria')}
                  className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/15 px-5 py-3 text-sm font-extrabold text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <span>
                    {currentTier === 'free'
                      ? 'Reclamar 1.º cupo GRATIS'
                      : currentTier === 'half_off'
                      ? 'Elegir Curso (Bs 44.50)'
                      : 'Elegir Curso (Bs 89.-)'}
                  </span>
                </button>
              </div>

              {/* Plan 2: Asesoría Completa 1 a 1 */}
              <div className="flex flex-col justify-between rounded-3xl border border-emerald-400/60 bg-gradient-to-b from-emerald-950/50 to-slate-950 p-6 shadow-2xl shadow-emerald-950/40">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-950">
                      Recomendado si ya tienes un caso
                    </span>
                    <span className="text-xs font-bold text-emerald-300">
                      Atención 1 a 1
                    </span>
                  </div>

                  <h3 className="mt-4 text-xl font-extrabold text-white">
                    Servicio de Asesoría Completa 1 a 1
                  </h3>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-emerald-400">
                      Bs 189.-
                    </span>
                    <span className="text-xs text-slate-300">
                      Pago único · Incluye el Curso de 3 Horas
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong className="text-white">
                          Incluye acceso total al Curso en Vivo de 3 Horas
                        </strong>{' '}
                        (Viernes 18/12 · 7:00 PM).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong className="text-white">
                          Revisión directa 1 a 1 de tu caso:
                        </strong>{' '}
                        analizamos tus capturas, extractos y cronología.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong className="text-white">
                          Redacción personalizada de reclamo formal
                        </strong>{' '}
                        listo para presentar ante tu Banco y escalar a la ASFI.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        Plan de contingencia y resguardo de fondos en entidades
                        reguladas por ASFI.
                      </span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleChoosePlan('asesoria-completa-asfi')}
                  className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Elegir Asesoría Completa 1 a 1 (Bs 189.-)</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Sticky Mobile CTA Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-white">
              Curso Viernes 18/12 ·{' '}
              {currentPriceBs === 0
                ? '1.º GRATIS'
                : currentTier === 'half_off'
                ? 'Bs 44.50'
                : 'Bs 89.-'}
            </p>
            <p className="text-[11px] text-emerald-300">
              Quedan {disponibles} de {totalCupos} cupos
            </p>
          </div>
          <a
            href="#registro-curso"
            onClick={() => setSelectedPlan('curso-seguridad-bancaria')}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:bg-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Inscribirme</span>
          </a>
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

      {/* Contextualized Chat Widget */}
      <ChatWidget isOpen={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}
