export type AmortizationCurrency = 'BOB' | 'USD';

export type AmortizationStrategy = 'reducir_cuota' | 'reducir_plazo';

export interface AmortizationInput {
  currentBalance: number;
  annualRatePercent: number;
  remainingMonths: number;
  extraPayment: number;
  currency: AmortizationCurrency;
}

export interface AmortizationWarning {
  id: string;
  title: string;
  description: string;
}

export interface AmortizationResult {
  input: AmortizationInput;
  newBalance: number;
  currentMonthlyInstallment: number;
  baselineTotalInterest: number;
  newInstallmentReduceCuota: number;
  monthlySavingsReduceCuota: number;
  totalInterestSavedReduceCuota: number;
  newMonthsReducePlazo: number;
  monthsSavedReducePlazo: number;
  totalInterestSavedReducePlazo: number;
  warningsTitle: string;
  warnings: AmortizationWarning[];
}

export interface AmortizationSummaryPayload {
  strategy: AmortizationStrategy;
  currency: AmortizationCurrency;
  currentBalance: number;
  annualRatePercent: number;
  remainingMonths: number;
  extraPayment: number;
  currentMonthlyInstallment: number;
  newInstallmentReduceCuota: number;
  monthlySavingsReduceCuota: number;
  totalInterestSavedReduceCuota: number;
  newMonthsReducePlazo: number;
  monthsSavedReducePlazo: number;
  totalInterestSavedReducePlazo: number;
  summaryText: string;
}

export const AMORTIZATION_WARNINGS_TITLE =
  'Si vas a amortizar tu crédito, debes saber esto';

export const AMORTIZATION_WARNINGS: AmortizationWarning[] = [
  {
    id: 'capital-vs-adelanto',
    title: '1. Abono a capital vs. adelanto de cuotas',
    description:
      'Al pagar en ventanilla o banca digital, exige por escrito que el monto vaya directo a amortización de capital (reducción de cuota o plazo). Si el banco lo registra como "adelanto de cuotas", te seguirán cobrando los intereses de esos meses.',
  },
  {
    id: 'comision-prepago-asfi',
    title: '2. Comisión por prepago (ASFI y contrato)',
    description:
      'Revisa tu contrato y la normativa ASFI vigente antes de abonar: muchos créditos (como Vivienda de Interés Social) están exentos de penalidad, pero otros contemplan comisiones o condiciones mínimas según el porcentaje prepagado.',
  },
  {
    id: 'seguro-desgravamen',
    title: '3. Impacto en el seguro de desgravamen',
    description:
      'El seguro de desgravamen se calcula mensualmente sobre tu saldo de capital adeudado. Al amortizar capital también reduces el costo de este seguro mes a mes, potenciando el ahorro real especialmente al acortar el plazo.',
  },
];

function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 100) / 100);
}

/**
 * Calcula la cuota mensual bajo sistema francés (cuota constante).
 */
export function calculateMonthlyInstallment(
  principal: number,
  monthlyRate: number,
  months: number
): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate <= 0) {
    return principal / months;
  }
  const factor = Math.pow(1 + monthlyRate, -months);
  return (principal * monthlyRate) / (1 - factor);
}

/**
 * Formatea un monto en Bolivianos (Bs.) o Dólares ($us).
 */
export function formatCurrencyAmount(
  amount: number,
  currency: AmortizationCurrency,
  decimals = 0
): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const formatted = safe.toLocaleString('es-BO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return currency === 'USD' ? `$us ${formatted}` : `Bs. ${formatted}`;
}

/**
 * Simula la amortización extraordinaria de un crédito en Bolivia (BOB/USD)
 * comparando la línea base (sin amortizar) contra:
 *  a) Reducir Cuota (mismo plazo restante, menor cuota mensual)
 *  b) Reducir Plazo (misma cuota mensual, menos meses)
 */
export function calculateAmortization(
  rawInput: AmortizationInput
): AmortizationResult {
  const currentBalance = Math.max(0, Number(rawInput.currentBalance) || 0);
  const annualRatePercent = Math.max(0, Math.min(100, Number(rawInput.annualRatePercent) || 0));
  const remainingMonths = Math.max(1, Math.round(Number(rawInput.remainingMonths) || 1));
  const rawExtra = Math.max(0, Number(rawInput.extraPayment) || 0);
  const extraPayment = Math.min(currentBalance, rawExtra);
  const currency: AmortizationCurrency = rawInput.currency === 'USD' ? 'USD' : 'BOB';

  const normalizedInput: AmortizationInput = {
    currentBalance,
    annualRatePercent,
    remainingMonths,
    extraPayment,
    currency,
  };

  const monthlyRate = annualRatePercent / 100 / 12;
  const currentInstallmentExact = calculateMonthlyInstallment(
    currentBalance,
    monthlyRate,
    remainingMonths
  );
  const baselineTotalInterestExact = Math.max(
    0,
    currentInstallmentExact * remainingMonths - currentBalance
  );

  const newBalance = Math.max(0, currentBalance - extraPayment);

  // Caso sin abono extra o saldo inválido
  if (currentBalance <= 0 || extraPayment <= 0) {
    return {
      input: normalizedInput,
      newBalance: roundCurrency(currentBalance),
      currentMonthlyInstallment: roundCurrency(currentInstallmentExact),
      baselineTotalInterest: roundCurrency(baselineTotalInterestExact),
      newInstallmentReduceCuota: roundCurrency(currentInstallmentExact),
      monthlySavingsReduceCuota: 0,
      totalInterestSavedReduceCuota: 0,
      newMonthsReducePlazo: remainingMonths,
      monthsSavedReducePlazo: 0,
      totalInterestSavedReducePlazo: 0,
      warningsTitle: AMORTIZATION_WARNINGS_TITLE,
      warnings: AMORTIZATION_WARNINGS,
    };
  }

  // Caso cancelación total del saldo
  if (newBalance <= 0.01) {
    return {
      input: normalizedInput,
      newBalance: 0,
      currentMonthlyInstallment: roundCurrency(currentInstallmentExact),
      baselineTotalInterest: roundCurrency(baselineTotalInterestExact),
      newInstallmentReduceCuota: 0,
      monthlySavingsReduceCuota: roundCurrency(currentInstallmentExact),
      totalInterestSavedReduceCuota: roundCurrency(baselineTotalInterestExact),
      newMonthsReducePlazo: 0,
      monthsSavedReducePlazo: remainingMonths,
      totalInterestSavedReducePlazo: roundCurrency(baselineTotalInterestExact),
      warningsTitle: AMORTIZATION_WARNINGS_TITLE,
      warnings: AMORTIZATION_WARNINGS,
    };
  }

  // Estrategia A: Reducir Cuota (mismo plazo, menor cuota)
  const newInstallmentExact = calculateMonthlyInstallment(
    newBalance,
    monthlyRate,
    remainingMonths
  );
  const monthlySavingsExact = Math.max(
    0,
    currentInstallmentExact - newInstallmentExact
  );
  const totalInterestReduceCuotaExact = Math.max(
    0,
    newInstallmentExact * remainingMonths - newBalance
  );
  const totalInterestSavedReduceCuotaExact = Math.max(
    0,
    baselineTotalInterestExact - totalInterestReduceCuotaExact
  );

  // Estrategia B: Reducir Plazo (misma cuota, menos meses)
  let simBalance = newBalance;
  let totalInterestReducePlazoExact = 0;
  let newMonthsReducePlazo = remainingMonths;

  for (let month = 1; month <= remainingMonths; month++) {
    const interestForMonth = simBalance * monthlyRate;
    totalInterestReducePlazoExact += interestForMonth;

    if (simBalance + interestForMonth <= currentInstallmentExact + 0.01) {
      newMonthsReducePlazo = month;
      simBalance = 0;
      break;
    }

    const principalPaid = currentInstallmentExact - interestForMonth;
    if (principalPaid <= 0) {
      newMonthsReducePlazo = remainingMonths;
      break;
    }
    simBalance -= principalPaid;
  }

  const monthsSavedReducePlazo = Math.max(
    0,
    remainingMonths - newMonthsReducePlazo
  );
  const totalInterestSavedReducePlazoExact = Math.max(
    0,
    baselineTotalInterestExact - totalInterestReducePlazoExact
  );

  return {
    input: normalizedInput,
    newBalance: roundCurrency(newBalance),
    currentMonthlyInstallment: roundCurrency(currentInstallmentExact),
    baselineTotalInterest: roundCurrency(baselineTotalInterestExact),
    newInstallmentReduceCuota: roundCurrency(newInstallmentExact),
    monthlySavingsReduceCuota: roundCurrency(monthlySavingsExact),
    totalInterestSavedReduceCuota: roundCurrency(totalInterestSavedReduceCuotaExact),
    newMonthsReducePlazo,
    monthsSavedReducePlazo,
    totalInterestSavedReducePlazo: roundCurrency(totalInterestSavedReducePlazoExact),
    warningsTitle: AMORTIZATION_WARNINGS_TITLE,
    warnings: AMORTIZATION_WARNINGS,
  };
}

/**
 * Construye el resumen estructurado para pasar a los modales del embudo
 * (clase gratuita o asesoría personalizada) y al registro de órdenes/WhatsApp.
 */
export function buildAmortizationSummaryPayload(
  result: AmortizationResult,
  strategy: AmortizationStrategy
): AmortizationSummaryPayload {
  const { input } = result;
  const strategyLabel =
    strategy === 'reducir_plazo' ? 'Reducir Plazo' : 'Reducir Cuota';
  const summaryText =
    strategy === 'reducir_plazo'
      ? `Saldo: ${formatCurrencyAmount(input.currentBalance, input.currency)} | Tasa: ${input.annualRatePercent}% | Plazo: ${input.remainingMonths} meses | Abono extra: ${formatCurrencyAmount(input.extraPayment, input.currency)} | Estrategia: ${strategyLabel} (ahorra ${result.monthsSavedReducePlazo} meses y ${formatCurrencyAmount(result.totalInterestSavedReducePlazo, input.currency)} en intereses).`
      : `Saldo: ${formatCurrencyAmount(input.currentBalance, input.currency)} | Tasa: ${input.annualRatePercent}% | Plazo: ${input.remainingMonths} meses | Abono extra: ${formatCurrencyAmount(input.extraPayment, input.currency)} | Estrategia: ${strategyLabel} (cuota baja de ${formatCurrencyAmount(result.currentMonthlyInstallment, input.currency)} a ${formatCurrencyAmount(result.newInstallmentReduceCuota, input.currency)}, ahorrando ${formatCurrencyAmount(result.totalInterestSavedReduceCuota, input.currency)} en intereses).`;

  return {
    strategy,
    currency: input.currency,
    currentBalance: input.currentBalance,
    annualRatePercent: input.annualRatePercent,
    remainingMonths: input.remainingMonths,
    extraPayment: input.extraPayment,
    currentMonthlyInstallment: result.currentMonthlyInstallment,
    newInstallmentReduceCuota: result.newInstallmentReduceCuota,
    monthlySavingsReduceCuota: result.monthlySavingsReduceCuota,
    totalInterestSavedReduceCuota: result.totalInterestSavedReduceCuota,
    newMonthsReducePlazo: result.newMonthsReducePlazo,
    monthsSavedReducePlazo: result.monthsSavedReducePlazo,
    totalInterestSavedReducePlazo: result.totalInterestSavedReducePlazo,
    summaryText,
  };
}
