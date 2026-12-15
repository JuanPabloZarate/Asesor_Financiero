import type { CreditType, DiagnosticInput, DiagnosticResult } from '@/types';
import { EXPRESS_PRODUCT_SLUG, FINANCIAL_NEWS_BOLIVIA } from '@/data/knowledgeBase';

const CREDIT_LABELS: Record<CreditType, string> = {
  vivienda: 'Crédito de Vivienda',
  vivienda_social: 'Crédito de Vivienda Social',
  consumo: 'Crédito de Consumo',
  pyme: 'Crédito PyME / Productivo',
  vehiculo: 'Crédito Vehicular',
  otro: 'Crédito en Bolivia',
};

function roundToNearest10(value: number): number {
  return Math.max(50, Math.round(value / 10) * 10);
}

function roundToNearest50(value: number): number {
  return Math.max(500, Math.round(value / 50) * 50);
}

/**
 * Motor gratuito de valor inicial para créditos en Bolivia.
 * Acepta entrada simplificada (cuota actual y aumento percibido) sin requerir tipo de crédito, banco ni seguros.
 * Devuelve posibles causas detectadas, noticias financieras e impacto ASFI, viabilidad y rango de ahorro mensual en Bs.
 */
export function calculateFreeDiagnostic(input: DiagnosticInput): DiagnosticResult {
  const creditType: CreditType = input.creditType ?? 'otro';
  const installment = Math.max(200, Number(input.currentInstallmentBs) || 1500);
  const currency = input.currency ?? 'BOB';

  let increaseBs = Number(input.increaseAmountBs) || 0;
  let increasePct = Number(input.increasePercent) || 0;

  if (increaseBs > 0 && increasePct <= 0) {
    const previousInstallment = Math.max(100, installment - increaseBs);
    increasePct = (increaseBs / previousInstallment) * 100;
  } else if (increasePct > 0 && increaseBs <= 0) {
    increaseBs = (installment * increasePct) / (100 + increasePct);
  } else if (increaseBs <= 0 && increasePct <= 0) {
    increasePct = 10;
    increaseBs = installment * 0.09;
  }

  let score = 0;
  if (increasePct >= 12 || increaseBs >= 250) score += 3;
  else if (increasePct >= 6 || increaseBs >= 100) score += 2;
  else score += 1;

  if (creditType === 'vivienda' || creditType === 'pyme') score += 2;
  if (input.hasInsuranceIncrease) score += 2;
  if (currency === 'USD') score += 1;

  let viability: DiagnosticResult['viability'] = 'baja';
  let viabilityLabel = 'Viabilidad Moderada — Conviene evaluar reprogramación y revisión de seguros';

  if (score >= 4) {
    viability = 'alta';
    viabilityLabel = 'Alta Viabilidad de Reclamo ASFI o Reprogramación para Bajar Cuota';
  } else if (score >= 2) {
    viability = 'media';
    viabilityLabel = 'Viabilidad Media — Posible ajuste de tasa/seguros o reprogramación';
  }

  const baseRecoverMin = increaseBs * (viability === 'alta' ? 0.45 : 0.35);
  const baseRecoverMax = increaseBs * (viability === 'alta' ? 0.85 : 0.7);

  const structuralMin = installment * (viability === 'alta' ? 0.06 : 0.045);
  const structuralMax = installment * (viability === 'alta' ? 0.16 : 0.12);

  const rawMin = Math.max(baseRecoverMin, structuralMin);
  const rawMax = Math.max(rawMin + 35, Math.max(baseRecoverMax, structuralMax));

  const estimatedMonthlySavingsMinBs = roundToNearest10(rawMin);
  const estimatedMonthlySavingsMaxBs = Math.max(
    estimatedMonthlySavingsMinBs + 50,
    roundToNearest10(rawMax)
  );
  const estimatedAnnualSavingsMaxBs = roundToNearest50(
    estimatedMonthlySavingsMaxBs * 12
  );

  const likelyCauses: string[] = [
    'Variación en la TRe (Tasa de Referencia del BCB, Ley N° 393 y RNSF de ASFI): se calcula mensualmente según el costo promedio de depósitos del sistema y modifica créditos a tasa variable (TRe + Spread fijo). Si el ajuste excede la TRe oficial o no fue notificado previamente, es observable.',
    'Recálculo del seguro de desgravamen (que cubre el saldo de tu deuda ante fallecimiento o invalidez total y permanente) o primas de cesantía/comisiones aplicadas sin desglose claro.',
    'Diferimiento de pago o ajuste en seguros/cuotas: sujeto a revisión y reclamación formal ingresando tu Punto de Reclamo (PR) ante el banco y escalamiento a ASFI si no hay respaldo contractual.',
  ];

  if (currency === 'USD') {
    likelyCauses.push(
      'Impacto por moneda extranjera (USD), comisiones de cambio o condiciones de conversión.'
    );
  }

  const bankFragment = input.bankName ? ` en ${input.bankName}` : '';
  const creditLabel = CREDIT_LABELS[creditType] ?? 'Crédito en Bolivia';

  const recommendedAction =
    viability === 'alta'
      ? `Escanear tu plan de pagos y pagos iniciales${bankFragment} con un experto para validar si corresponde reclamo formal en Punto de Reclamo (PRM) / ASFI, reprogramación para bajar tu cuota y verificar cómo te cubre tu seguro.`
      : `Realizar el escaneo de tu plan de pagos y pagos iniciales${bankFragment} para evaluar reprogramación que baje tu cuota, detectar cobros revisables ante ASFI y verificar de forma sencilla tu seguro.`;

  const hookSummary =
    `Para tu ${creditLabel}${bankFragment} (cuota actual Bs. ${installment.toLocaleString('es-BO')}), estimamos un alivio potencial de Bs. ${estimatedMonthlySavingsMinBs} a Bs. ${estimatedMonthlySavingsMaxBs}/mes (hasta Bs. ${estimatedAnnualSavingsMaxBs.toLocaleString('es-BO')}/año). Con el Diagnóstico Express (Bs. 49) un experto escanea tu plan de pagos y pagos iniciales en <24h, evalúa reprogramación o reclamo ASFI y verifica la cobertura de tu seguro.`;

  return {
    viability,
    viabilityLabel,
    estimatedMonthlySavingsMinBs,
    estimatedMonthlySavingsMaxBs,
    estimatedAnnualSavingsMaxBs,
    likelyCauses: likelyCauses.slice(0, 3),
    recommendedAction,
    hookSummary,
    recommendedProductSlug: EXPRESS_PRODUCT_SLUG,
    financialNews: FINANCIAL_NEWS_BOLIVIA,
  };
}
