import type { CreditType } from '@/types';

export const AMORTIZATION_WHATSAPP_NUMBER = '59167320332';

export function buildAmortizationWhatsAppUrl(message: string): string {
  return `https://wa.me/${AMORTIZATION_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    message
  )}`;
}

export const AMORTIZATION_CREDIT_TYPES: { id: CreditType; label: string }[] = [
  { id: 'vivienda', label: 'Vivienda' },
  { id: 'vivienda_social', label: 'Vivienda Social' },
  { id: 'consumo', label: 'Consumo' },
  { id: 'pyme', label: 'PyME / Micro' },
  { id: 'vehiculo', label: 'Vehículo' },
  { id: 'otro', label: 'Otro' },
];

export const AMORTIZATION_BANKS: string[] = [
  'BNB',
  'Banco Unión',
  'Mercantil Santa Cruz',
  'BCP',
  'Banco Bisa',
  'Banco FIE',
  'Banco Ganadero',
  'BancoSol',
  'Banco Económico',
  'Otro',
];

export interface AmortizationSummaryContext {
  currency?: 'BOB' | 'USD' | string;
  currentBalance?: number;
  annualRatePercent?: number;
  remainingMonths?: number;
  extraPayment?: number;
  strategy?: 'reducir_cuota' | 'reducir_plazo' | string;
  currentMonthlyInstallment?: number;
  newInstallmentReduceCuota?: number;
  monthlySavingsReduceCuota?: number;
  totalInterestSavedReduceCuota?: number;
  newMonthsReducePlazo?: number;
  monthsSavedReducePlazo?: number;
  totalInterestSavedReducePlazo?: number;
  summaryText?: string;
}

export function formatAmortizationSummary(
  summary?: AmortizationSummaryContext | string | null
): string {
  if (!summary) return '';
  if (typeof summary === 'string') return summary.trim();
  if (summary.summaryText && summary.summaryText.trim()) {
    return summary.summaryText.trim();
  }

  const unit = summary.currency === 'USD' ? 'USD' : 'Bs.';
  const parts: string[] = [];

  if (typeof summary.currentBalance === 'number') {
    parts.push(`Saldo: ${summary.currentBalance.toLocaleString('es-BO')} ${unit}`);
  }
  if (typeof summary.annualRatePercent === 'number') {
    parts.push(`Tasa: ${summary.annualRatePercent}%`);
  }
  if (typeof summary.remainingMonths === 'number') {
    parts.push(`Plazo restante: ${summary.remainingMonths} meses`);
  }
  if (typeof summary.extraPayment === 'number') {
    parts.push(`Abono extra: ${summary.extraPayment.toLocaleString('es-BO')} ${unit}`);
  }
  if (typeof summary.monthlySavingsReduceCuota === 'number') {
    parts.push(
      `Ahorro mensual (reducir cuota): ${summary.monthlySavingsReduceCuota.toLocaleString('es-BO')} ${unit}`
    );
  }
  if (typeof summary.monthsSavedReducePlazo === 'number') {
    parts.push(`Meses ahorrados (reducir plazo): ${summary.monthsSavedReducePlazo}`);
  }
  if (typeof summary.totalInterestSavedReducePlazo === 'number') {
    parts.push(
      `Interés ahorrado (reducir plazo): ${summary.totalInterestSavedReducePlazo.toLocaleString('es-BO')} ${unit}`
    );
  }

  return parts.join(' | ');
}

export const FREE_CLASS_OFFER = {
  slug: 'clase-gratuita-amortizacion',
  badge: 'Clase en vivo hoy · Cupos gratuitos',
  title:
    'Clase Gratuita de Hoy: Cómo amortizar tu crédito sin regalarle intereses al banco',
  subtitle:
    'Aprende en 45 minutos qué exigir en ventanilla antes de abonar capital, cuándo reducir cuota o plazo y cómo evitar que tu abono se vaya a adelanto de cuotas.',
  scheduleLabel: 'Sesión de hoy · Acceso por WhatsApp',
  highlights: [
    'Amortización directa a capital vs. adelanto de cuotas (la trampa más común)',
    'Cómo verificar comisiones de prepago en tu contrato y normativa ASFI',
    'Criterio práctico: cuándo conviene reducir cuota y cuándo reducir plazo',
  ],
  ctaLabel: 'Inscribirme gratis a la clase de hoy',
} as const;

export const SPECIALIZED_CLASS_OFFER = {
  slug: 'clase-especializada-amortizacion-129',
  badge: 'Primeros 20 cupos · Incluye asesoría completa',
  title: 'Clase Especializada de Amortización — 2 Horas',
  price_bs: 129,
  original_price_bs: 250,
  duration: '2 horas en vivo + taller práctico',
  promo: 'Primeros 20 cupos · Incluye asesoría completa',
  subtitle:
    'Domina el cálculo real de tu plan de pagos, audita tu seguro de desgravamen y llévate tu estrategia lista para presentar en tu banco.',
  includes: [
    '2 horas de clase especializada paso a paso con casos reales de Bolivia',
    'Incluye asesoría completa 1 a 1 para revisar tu crédito (solo primeros 20 cupos)',
    'Modelo de carta y solicitud formal para amortización directa a capital',
    'Revisión de seguro de desgravamen y cláusulas de prepago ante ASFI',
  ],
  ctaLabel: 'Reservar por 129 Bs. con QR',
} as const;

export const CASE_ADVISORY_OFFER = {
  slug: 'asesoria-amortizacion-caso',
  badge: 'Atención 1 a 1 · Tu caso específico',
  title: 'Asesoría Especializada de Cada Caso',
  subtitle:
    '¿Ya tienes un monto listo para amortizar o tu banco te puso trabas? Analizamos tu contrato, plan de pagos y seguro de forma personalizada.',
  highlights: [
    'Revisión puntual de tu contrato y cláusulas de amortización anticipada',
    'Cálculo exacto de ahorro en intereses, cuota y seguro de desgravamen',
    'Acompañamiento directo por WhatsApp para que el banco aplique bien tu abono',
  ],
  ctaLabel: 'Solicitar asesoría para mi caso',
} as const;

export const AMORTIZATION_WARNINGS = {
  title: 'Si vas a amortizar tu crédito, debes saber esto',
  subtitle:
    'Antes de depositar dinero extra en tu banco, verifica estos 3 puntos clave para no perder miles de bolivianos en intereses o comisiones.',
  items: [
    {
      title: '1. Amortizar a capital NO es lo mismo que adelantar cuotas',
      description:
        'Si solo depositas en ventanilla sin instrucción escrita de amortización extraordinaria a capital, muchos bancos lo registran como adelanto de cuotas futuras y sigues pagando los mismos intereses.',
    },
    {
      title: '2. Revisa tu contrato y la normativa ASFI sobre prepago',
      description:
        'Verifica si tu contrato tiene penalidad o comisión por pago anticipado y en qué porcentaje. En varios créditos regulados existen reglas específicas que te protegen.',
    },
    {
      title: '3. Impacto real en tu seguro de desgravamen',
      description:
        'Al bajar el saldo de capital o acortar el plazo, también debe recalcularse la base sobre la que te cobran el seguro de desgravamen cada mes.',
    },
  ],
} as const;
