import type {
  TreAuditInput,
  TreAuditResult,
  TreCreditType,
  TreCurrency,
  TreEntry,
  TreSemaphore,
} from '@/types';

const CREDIT_LABELS: Record<TreCreditType, string> = {
  vivienda: 'Crédito de Vivienda',
  vivienda_interes_social: 'Vivienda de Interés Social (Tasa Regulada)',
  consumo: 'Crédito de Consumo',
  pyme: 'Crédito PyME',
  microcredito: 'Microcrédito',
  vehiculo: 'Crédito Vehicular',
  otro: 'Otro Crédito',
};

const CURRENCY_LABELS: Record<TreCurrency, string> = {
  BOB: 'Moneda Nacional (Bs.)',
  USD: 'Moneda Extranjera (USD)',
  UFV: 'UFV',
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getTreValueByCurrency(entry: TreEntry, currency: TreCurrency): number {
  if (currency === 'USD') return Number(entry.tre_me) || 0;
  if (currency === 'UFV') return Number(entry.tre_ufv) || 0;
  return Number(entry.tre_mn) || 0;
}

export function sortTreEntries(entries: TreEntry[]): TreEntry[] {
  return [...entries].sort((a, b) => a.period.localeCompare(b.period));
}

function findEntryForPeriod(
  sorted: TreEntry[],
  targetPeriod: string
): { entry: TreEntry; exact: boolean } {
  const exact = sorted.find((e) => e.period === targetPeriod);
  if (exact) return { entry: exact, exact: true };

  // Fallback: latest period <= targetPeriod, or earliest available
  const prior = [...sorted].reverse().find((e) => e.period <= targetPeriod);
  if (prior) return { entry: prior, exact: false };
  return { entry: sorted[0], exact: false };
}

/**
 * Ejecuta la auditoría de TRe (BCB) para un crédito específico y genera
 * el semáforo, comparativa numérica, texto para WhatsApp y bloque del Diagnóstico Express.
 */
export function runTreAudit(
  input: TreAuditInput,
  entries: TreEntry[],
  expressPriceBs = 35
): TreAuditResult {
  const sorted = sortTreEntries(entries);
  if (sorted.length === 0) {
    throw new Error('No hay datos históricos de TRe cargados.');
  }

  const latestEntry = sorted[sorted.length - 1];
  const targetPeriod = input.targetPeriod?.trim() || latestEntry.period;

  const refMatch = findEntryForPeriod(sorted, input.referencePeriod);
  const curMatch = findEntryForPeriod(sorted, targetPeriod);

  const treInitialPct = round2(getTreValueByCurrency(refMatch.entry, input.currency));
  const treCurrentPct = round2(getTreValueByCurrency(curMatch.entry, input.currency));
  const deltaPP = round2(treCurrentPct - treInitialPct);
  const deltaPB = Math.round(deltaPP * 100);

  const rawRateInput = Math.max(0, Number(input.initialRateOrSpreadPct) || 0);
  const theoreticalRateInitialPct = input.isSpreadOnly
    ? round2(treInitialPct + rawRateInput)
    : round2(rawRateInput > 0 ? rawRateInput : treInitialPct + 5);

  const theoreticalRateCurrentPct = round2(theoreticalRateInitialPct + deltaPP);

  const prevInst = Math.max(1, Number(input.previousInstallmentBs) || 1);
  const currInst = Math.max(0, Number(input.currentInstallmentBs) || 0);
  const actualInstallmentIncreaseBs = round2(currInst - prevInst);
  const actualInstallmentIncreasePct = round2((actualInstallmentIncreaseBs / prevInst) * 100);

  // Cota superior conservadora de impacto en cuota por variación pura de tasa
  const estimatedInstallmentIncreasePct =
    deltaPP > 0
      ? round2((deltaPP / Math.max(theoreticalRateInitialPct, 1)) * 100)
      : 0;

  const excessGapPct = round2(
    actualInstallmentIncreasePct - estimatedInstallmentIncreasePct
  );

  const observations: string[] = [];
  if (!refMatch.exact) {
    observations.push(
      `No existe registro exacto para ${input.referencePeriod}; se usó el periodo más cercano (${refMatch.entry.period}).`
    );
  }
  if (!curMatch.exact) {
    observations.push(
      `No existe registro exacto para ${targetPeriod}; se usó el periodo más cercano (${curMatch.entry.period}).`
    );
  }

  let semaphore: TreSemaphore = 'coincide_bcb';
  let semaphoreLabel = 'Coincide con variación TRe (BCB)';

  if (
    input.rateModality === 'fija' &&
    actualInstallmentIncreaseBs > 0
  ) {
    semaphore = 'inconsistente_fija_regulada';
    semaphoreLabel = 'Inconsistente: Crédito a Tasa Fija con alza de cuota';
    observations.push(
      'Un crédito pactado a tasa fija no debería sufrir incrementos por variación de la TRe. Verificar si el alza proviene de seguros (desgravamen/cesantía), comisiones o cambio de tramo no informado.'
    );
  } else if (
    input.creditType === 'vivienda_interes_social' &&
    actualInstallmentIncreaseBs > 0
  ) {
    semaphore = 'inconsistente_fija_regulada';
    semaphoreLabel = 'Inconsistente: Vivienda de Interés Social (Tasa Regulada)';
    observations.push(
      'Los créditos de Vivienda de Interés Social cuentan con topes máximos regulados por Ley N° 393 y Decretos Supremos vigentes; un ajuste por TRe que supere el techo regulado es observable vía PRM/ASFI.'
    );
  } else if (
    actualInstallmentIncreaseBs > 0 &&
    (deltaPP <= 0 || excessGapPct > 1.5)
  ) {
    semaphore = 'posible_exceso';
    semaphoreLabel = 'Posible Exceso: Alza de cuota supera la variación oficial TRe';
    if (deltaPP <= 0) {
      observations.push(
        `La TRe oficial en ${CURRENCY_LABELS[input.currency]} varió ${deltaPP} pp (${deltaPB} pb), por lo que no justifica un incremento de Bs. ${actualInstallmentIncreaseBs.toFixed(2)} en la cuota.`
      );
    } else {
      observations.push(
        `La cuota subió ${actualInstallmentIncreasePct}% (+Bs. ${actualInstallmentIncreaseBs.toFixed(2)}), superando en ${excessGapPct} pp el impacto máximo atribuible a la TRe (${estimatedInstallmentIncreasePct}%).`
      );
    }
  } else {
    observations.push(
      `El ajuste observado (+${actualInstallmentIncreasePct}%) se encuentra dentro del margen atribuible a la variación de la TRe (${deltaPP >= 0 ? '+' : ''}${deltaPP} pp / ${deltaPB} pb). Conviene verificar igualmente primas de seguros y periodicidad (${input.reviewFrequency}).`
    );
  }

  if (input.rateModality === 'mixta_fija_luego_variable') {
    observations.push(
      'Modalidad mixta detectada: validar si ya venció el periodo inicial de tasa fija y si la entidad notificó previamente el paso a TRe + Spread.'
    );
  }

  const bankFragment = input.bankName?.trim() ? ` (${input.bankName.trim()})` : '';
  const creditLabel = CREDIT_LABELS[input.creditType];
  const deltaSign = deltaPP >= 0 ? '+' : '';

  const whatsappSummary = [
    `*Auditoría TRe (BCB) — Diagnóstico Express (Bs. ${expressPriceBs})*`,
    `• *Crédito:* ${creditLabel}${bankFragment} · ${CURRENCY_LABELS[input.currency]}`,
    `• *Periodo evaluado:* ${refMatch.entry.period} vs. ${curMatch.entry.period} (revisión ${input.reviewFrequency})`,
    `• *TRe oficial BCB:* ${treInitialPct}% → ${treCurrentPct}% (${deltaSign}${deltaPP} pp / ${deltaSign}${deltaPB} pb)`,
    `• *Tu cuota:* Bs. ${prevInst.toLocaleString('es-BO')} → Bs. ${currInst.toLocaleString('es-BO')} (${actualInstallmentIncreaseBs >= 0 ? '+' : ''}Bs. ${actualInstallmentIncreaseBs} / ${actualInstallmentIncreasePct}%)`,
    `• *Resultado:* ${semaphoreLabel}`,
    `• *Conclusión:* ${observations[0]}`,
  ].join('\n');

  const expressReportBlock = [
    `MÉTRICA TRe Y AUDITORÍA DE AJUSTE`,
    `Entidad / Crédito: ${input.bankName?.trim() || 'No especificada'} — ${creditLabel}`,
    `Moneda / Modalidad: ${CURRENCY_LABELS[input.currency]} | ${input.rateModality} | Revisión ${input.reviewFrequency}`,
    `Comparativa TRe BCB: ${refMatch.entry.period} (${treInitialPct}%) vs. ${curMatch.entry.period} (${treCurrentPct}%) | Variación: ${deltaSign}${deltaPP} pp (${deltaSign}${deltaPB} pb)`,
    `Tasa teórica estimada (TRe + Spread): ${theoreticalRateInitialPct}% → ${theoreticalRateCurrentPct}%`,
    `Impacto en cuota: Anterior Bs. ${prevInst.toFixed(2)} | Actual Bs. ${currInst.toFixed(2)} | Alza real: ${actualInstallmentIncreasePct}% vs. máx. teórico TRe: ${estimatedInstallmentIncreasePct}%`,
    `Dictamen TRe: ${semaphoreLabel}`,
    `Observaciones:`,
    ...observations.map((obs, idx) => `${idx + 1}. ${obs}`),
  ].join('\n');

  return {
    id: `tre_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    created_at: new Date().toISOString(),
    input,
    semaphore,
    semaphoreLabel,
    referencePeriod: refMatch.entry.period,
    currentPeriod: curMatch.entry.period,
    treInitialPct,
    treCurrentPct,
    deltaPercentagePoints: deltaPP,
    deltaBasisPoints: deltaPB,
    theoreticalRateInitialPct,
    theoreticalRateCurrentPct,
    estimatedInstallmentIncreasePct,
    actualInstallmentIncreaseBs,
    actualInstallmentIncreasePct,
    excessGapPct,
    observations,
    whatsappSummary,
    expressReportBlock,
  };
}

/**
 * Parsea un CSV simple con columnas: period,tre_mn,tre_me,tre_ufv,published_at,source
 */
export function parseTreCsv(csvText: string): TreEntry[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const entries: TreEntry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0 && line.toLowerCase().includes('period')) {
      continue;
    }
    const cols = line.split(/[;,]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 2) continue;

    const period = cols[0];
    if (!/^\d{4}-\d{2}$/.test(period)) continue;

    const tre_mn = Number(cols[1]);
    const tre_me = Number(cols[2] ?? cols[1]);
    const tre_ufv = Number(cols[3] ?? cols[1]);
    if (Number.isNaN(tre_mn)) continue;

    entries.push({
      period,
      tre_mn: round2(tre_mn),
      tre_me: round2(Number.isNaN(tre_me) ? tre_mn : tre_me),
      tre_ufv: round2(Number.isNaN(tre_ufv) ? tre_mn : tre_ufv),
      published_at: cols[4] || `${period}-28`,
      source: cols[5] || 'Importación CSV /admin',
      verified: true,
    });
  }

  return sortTreEntries(entries);
}
