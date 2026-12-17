'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Landmark,
  Lock,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { evaluateSecurityDiagnostic } from '@/lib/securityDiagnostic';
import type {
  SecurityDiagnosticInput,
  SecurityDiagnosticResult,
} from '@/types';

interface SecurityDiagnosticWizardProps {
  onBookFastService: (
    input: SecurityDiagnosticInput,
    result: SecurityDiagnosticResult
  ) => void;
  onOpenChatHelp?: () => void;
}

const BOLIVIA_BANKS = [
  'BNB',
  'Banco Unión',
  'Mercantil Santa Cruz',
  'BCP',
  'Banco Bisa',
  'Banco FIE',
  'Banco Ganadero',
  'Banco Económico',
  'Banco Sol',
  'Otro',
];

const INITIAL_INPUT: SecurityDiagnosticInput = {
  step1: {
    hasUnknownApps: false,
    hasRemoteAccessApps: false,
    hasSmsAccessibilityPermissions: false,
    hasExternalApkOrLoanApps: false,
  },
  step2: {
    receivedSuspiciousBankCalls: false,
    receivedPhishingLinks: false,
    noticedUnknownMovementsOrAlerts: false,
    usesSamePasswordElsewhere: false,
  },
  step3: {
    bankName: 'BNB',
    considersMovingMoney: false,
    prefersDiversifyingAsfi: true,
    needsUrgentAction: false,
  },
};

interface ToggleItemProps {
  checked: boolean;
  onToggle: () => void;
  title: string;
  description: string;
}

function ToggleItem({
  checked,
  onToggle,
  title,
  description,
}: ToggleItemProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
        checked
          ? 'border-emerald-400/70 bg-emerald-500/15 text-white shadow-sm'
          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-slate-700 hover:bg-slate-900'
      }`}
    >
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition ${
          checked
            ? 'border-emerald-400 bg-emerald-500 text-slate-950'
            : 'border-slate-600 bg-slate-950 text-transparent'
        }`}
      >
        ✓
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-snug text-white">
          {title}
        </span>
        <span className="mt-1 block text-xs leading-relaxed text-slate-400">
          {description}
        </span>
      </span>
    </button>
  );
}

export default function SecurityDiagnosticWizard({
  onBookFastService,
  onOpenChatHelp,
}: SecurityDiagnosticWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [input, setInput] = useState<SecurityDiagnosticInput>(INITIAL_INPUT);
  const [result, setResult] = useState<SecurityDiagnosticResult | null>(null);

  const toggleStep1 = (key: keyof SecurityDiagnosticInput['step1']) => {
    setInput((prev) => ({
      ...prev,
      step1: {
        ...prev.step1,
        [key]: !prev.step1[key],
      },
    }));
  };

  const toggleStep2 = (key: keyof SecurityDiagnosticInput['step2']) => {
    setInput((prev) => ({
      ...prev,
      step2: {
        ...prev.step2,
        [key]: !prev.step2[key],
      },
    }));
  };

  const toggleStep3Bool = (
    key: 'considersMovingMoney' | 'prefersDiversifyingAsfi' | 'needsUrgentAction'
  ) => {
    setInput((prev) => ({
      ...prev,
      step3: {
        ...prev.step3,
        [key]: !prev.step3[key],
      },
    }));
  };

  const handleEvaluate = () => {
    const evaluated = evaluateSecurityDiagnostic(input);
    setResult(evaluated);
  };

  const handleReset = () => {
    setResult(null);
    setStep(1);
  };

  const stepsMeta = [
    {
      num: 1 as const,
      label: 'Apps en tu teléfono',
      icon: Smartphone,
    },
    {
      num: 2 as const,
      label: 'Filtración de datos',
      icon: Lock,
    },
    {
      num: 3 as const,
      label: 'Mover y resguardar',
      icon: Landmark,
    },
  ];

  if (result) {
    const riskStyles =
      result.riskLevel === 'alto'
        ? {
            badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
            card: 'border-rose-500/30 bg-rose-950/20',
            dot: 'bg-rose-500',
            icon: ShieldAlert,
            iconColor: 'text-rose-400',
          }
        : result.riskLevel === 'medio'
        ? {
            badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
            card: 'border-amber-500/30 bg-amber-950/20',
            dot: 'bg-amber-400',
            icon: AlertTriangle,
            iconColor: 'text-amber-400',
          }
        : {
            badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
            card: 'border-emerald-500/30 bg-emerald-950/20',
            dot: 'bg-emerald-400',
            icon: ShieldCheck,
            iconColor: 'text-emerald-400',
          };

    const RiskIcon = riskStyles.icon;

    return (
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl shadow-black/40 backdrop-blur-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-800">
              <RiskIcon className={`h-6 w-6 ${riskStyles.iconColor}`} />
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${riskStyles.badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${riskStyles.dot}`} />
                Semáforo: {result.riskLabel}
              </span>
              <h3 className="mt-1 text-lg font-extrabold text-white sm:text-xl">
                Resultado de tu diagnóstico gratuito
              </h3>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Índice de riesgo
            </p>
            <p className="text-lg font-extrabold text-white">
              {result.score} / 100
            </p>
          </div>
        </div>

        <div className={`mt-4 rounded-2xl border p-4 ${riskStyles.card}`}>
          <p className="text-sm leading-relaxed text-slate-100">
            {result.summary}
          </p>
          {result.urgentAsfiRecommended && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-200">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              Recomendamos acción preventiva hoy y respaldo formal ante tu banco / ASFI.
            </p>
          )}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {result.step1Findings.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                1. Revisión de aplicaciones
              </p>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
                {result.step1Findings.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.step2Findings.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                2. Señales de filtración
              </p>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
                {result.step2Findings.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {result.step3Recommendations.length > 0 && (
          <div className="mt-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              3. Plan práctico para resguardar tu dinero
            </p>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-200">
              {result.step3Recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => onBookFastService(input, result)}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.99]"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Reservar asesoría personalizada (Bs 89.-)</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-xs font-bold text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Volver a evaluar</span>
          </button>
        </div>

        {onOpenChatHelp && (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={onOpenChatHelp}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-emerald-300"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>¿Prefieres consultar una duda puntual en el chat primero?</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      id="diagnostico-seguridad"
      className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl shadow-black/40 backdrop-blur-sm sm:p-7"
    >
      <div className="border-b border-slate-800 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Diagnóstico gratuito en 3 pasos
          </span>
          <span className="text-xs font-semibold text-slate-400">
            Paso {step} de 3 · Sin contraseñas ni PIN
          </span>
        </div>

        <h2 className="mt-2.5 text-lg font-extrabold text-white sm:text-xl">
          Revisa en 60 segundos qué tan expuesto está tu dinero hoy
        </h2>

        {/* Stepper */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {stepsMeta.map((item) => {
            const Icon = item.icon;
            const isActive = step === item.num;
            const isDone = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => setStep(item.num)}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition sm:px-3 ${
                  isActive
                    ? 'border-emerald-400/70 bg-emerald-500/15 text-white'
                    : isDone
                    ? 'border-emerald-500/30 bg-slate-950/80 text-emerald-300'
                    : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950'
                      : isDone
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {item.num}
                </span>
                <span className="hidden min-w-0 truncate text-xs font-bold sm:inline">
                  {item.label}
                </span>
                <Icon className="h-3.5 w-3.5 shrink-0 sm:hidden" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="mt-5">
        {step === 1 && (
          <div className="space-y-3">
            <div className="mb-3">
              <h3 className="text-base font-extrabold text-white">
                Paso 1: Identifica aplicaciones en tu teléfono
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Marca solo lo que hayas notado en tu celular. Muchas filtraciones
                comienzan por permisos silenciosos o apps instaladas por terceros.
              </p>
            </div>

            <ToggleItem
              checked={input.step1.hasUnknownApps}
              onToggle={() => toggleStep1('hasUnknownApps')}
              title="Hay aplicaciones que no recuerdo haber instalado"
              description="Íconos nuevos, nombres genéricos o apps que aparecieron después de abrir un enlace."
            />
            <ToggleItem
              checked={input.step1.hasRemoteAccessApps}
              onToggle={() => toggleStep1('hasRemoteAccessApps')}
              title="Instalé una app de acceso o soporte remoto"
              description="Por ejemplo AnyDesk, TeamViewer, RustDesk o similar por indicación de una llamada."
            />
            <ToggleItem
              checked={input.step1.hasSmsAccessibilityPermissions}
              onToggle={() => toggleStep1('hasSmsAccessibilityPermissions')}
              title="Alguna app tiene permiso de Accesibilidad o lectura de SMS"
              description="Permisos para leer mensajes con códigos OTP o controlar la pantalla."
            />
            <ToggleItem
              checked={input.step1.hasExternalApkOrLoanApps}
              onToggle={() => toggleStep1('hasExternalApkOrLoanApps')}
              title="Descargué APKs externas o apps de préstamos rápidos"
              description="Instalaciones fuera de Play Store / App Store o apps que pidieron acceso a contactos."
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="mb-3">
              <h3 className="text-base font-extrabold text-white">
                Paso 2: Verifica que tus datos no hayan sido filtrados
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Si alguien te contacta con tus datos exactos o ves alertas que no
                reconoces, conviene actuar antes de que ocurra un débito.
              </p>
            </div>

            <ToggleItem
              checked={input.step2.receivedSuspiciousBankCalls}
              onToggle={() => toggleStep2('receivedSuspiciousBankCalls')}
              title="Me llamaron sabiendo mi nombre, CI o datos de mi cuenta"
              description="Supuestos ejecutivos pidiendo confirmar códigos, tarjetas o actualizaciones urgentes."
            />
            <ToggleItem
              checked={input.step2.receivedPhishingLinks}
              onToggle={() => toggleStep2('receivedPhishingLinks')}
              title="Recibí SMS, WhatsApp o correos con enlaces de desbloqueo"
              description="Mensajes de 'cuenta suspendida', 'premio' o 'actualiza tu token' con links."
            />
            <ToggleItem
              checked={input.step2.noticedUnknownMovementsOrAlerts}
              onToggle={() => toggleStep2('noticedUnknownMovementsOrAlerts')}
              title="Vi alertas de inicio de sesión, OTP o movimientos raros"
              description="Códigos que no solicitaste, cobros pequeños de prueba o sesiones desconocidas."
            />
            <ToggleItem
              checked={input.step2.usesSamePasswordElsewhere}
              onToggle={() => toggleStep2('usesSamePasswordElsewhere')}
              title="Uso la misma contraseña o PIN en mi banco y otras apps"
              description="Si se filtró una cuenta externa, podrían probar la misma clave en tu banca."
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-white">
                Paso 3: Mover tu dinero puede ser una buena opción
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Evaluemos de forma práctica si te conviene diversificar en otra
                entidad regulada por ASFI, ajustar límites de transferencia y
                dejar respaldo formal.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-300">
                ¿En qué banco tienes tus fondos principales?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BOLIVIA_BANKS.map((bank) => {
                  const active = input.step3.bankName === bank;
                  return (
                    <button
                      key={bank}
                      type="button"
                      onClick={() =>
                        setInput((prev) => ({
                          ...prev,
                          step3: { ...prev.step3, bankName: bank },
                        }))
                      }
                      className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'bg-emerald-500 text-slate-950'
                          : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      {bank}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <ToggleItem
                checked={input.step3.considersMovingMoney}
                onToggle={() => toggleStep3Bool('considersMovingMoney')}
                title="Estoy considerando mover parte de mi dinero por precaución"
                description="Quiero evaluar cómo trasladar fondos sin bloquear mi operativa ni perder trazabilidad."
              />
              <ToggleItem
                checked={input.step3.prefersDiversifyingAsfi}
                onToggle={() => toggleStep3Bool('prefersDiversifyingAsfi')}
                title="Prefiero diversificar en entidades reguladas por ASFI"
                description="Separar cuenta operativa de cuenta de resguardo con límites diarios de transferencia."
              />
              <ToggleItem
                checked={input.step3.needsUrgentAction}
                onToggle={() => toggleStep3Bool('needsUrgentAction')}
                title="Necesito un plan de acción hoy mismo"
                description="Quiero pasos claros de resguardo y, si corresponde, guía de reclamo formal ante el banco / ASFI."
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-800 pt-4">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Anterior
          </button>
        ) : (
          <div className="text-[11px] text-slate-500">
            Respuesta inmediata · 100% confidencial
          </div>
        )}

        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
          >
            <span>Siguiente paso</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleEvaluate}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Ver mi diagnóstico gratuito</span>
          </button>
        )}
      </div>
    </div>
  );
}
