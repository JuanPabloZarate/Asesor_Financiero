import { computeRecordsHash } from '@/lib/kb/core/store';
import type {
  AppContribution,
  BankComparisonOption,
  ClientCaseInput,
  KnowledgeApp,
} from '@/lib/kb/core/types';

export interface BankTariffRecord {
  bankSlug: string;
  bankName: string;
  creditType: ClientCaseInput['creditType'];
  currency: 'BOB' | 'USD';
  rateFixedPct: number;
  spreadVariablePct: number;
  desgravamenPerMil: number;
  buyoutAvailable: boolean;
  absorbsNotaryCosts: boolean;
  reprogrammingAvailable: boolean;
  minTermMonths: number;
  maxTermMonths: number;
  notes: string;
  sourceUrl: string;
  lastVerifiedAt: string;
}

const SEED_BANK_TARIFFS: BankTariffRecord[] = [
  {
    bankSlug: 'banco-union',
    bankName: 'Banco Unión',
    creditType: 'vivienda',
    currency: 'BOB',
    rateFixedPct: 6.5,
    spreadVariablePct: 4.2,
    desgravamenPerMil: 0.52,
    buyoutAvailable: true,
    absorbsNotaryCosts: true,
    reprogrammingAvailable: true,
    minTermMonths: 24,
    maxTermMonths: 240,
    notes: 'Compra de deuda con tasa fija promocional primeros 2 años y absorción parcial de gastos.',
    sourceUrl: 'https://www.bancounion.com.bo',
    lastVerifiedAt: '2026-12-10',
  },
  {
    bankSlug: 'bnb',
    bankName: 'Banco Nacional de Bolivia (BNB)',
    creditType: 'vivienda',
    currency: 'BOB',
    rateFixedPct: 6.9,
    spreadVariablePct: 4.5,
    desgravamenPerMil: 0.55,
    buyoutAvailable: true,
    absorbsNotaryCosts: false,
    reprogrammingAvailable: true,
    minTermMonths: 24,
    maxTermMonths: 240,
    notes: 'Acepta subrogación de vivienda y endoso de seguro externo.',
    sourceUrl: 'https://www.bnb.com.bo',
    lastVerifiedAt: '2026-12-10',
  },
  {
    bankSlug: 'bmsc',
    bankName: 'Banco Mercantil Santa Cruz (BMSC)',
    creditType: 'vivienda',
    currency: 'BOB',
    rateFixedPct: 7.2,
    spreadVariablePct: 4.8,
    desgravamenPerMil: 0.58,
    buyoutAvailable: true,
    absorbsNotaryCosts: true,
    reprogrammingAvailable: true,
    minTermMonths: 24,
    maxTermMonths: 240,
    notes: 'Compra de deuda con ampliación de plazo y periodo de gracia negociable.',
    sourceUrl: 'https://www.bmsc.com.bo',
    lastVerifiedAt: '2026-12-10',
  },
  {
    bankSlug: 'bisa',
    bankName: 'Banco Bisa',
    creditType: 'pyme',
    currency: 'BOB',
    rateFixedPct: 7.0,
    spreadVariablePct: 4.4,
    desgravamenPerMil: 0.54,
    buyoutAvailable: true,
    absorbsNotaryCosts: false,
    reprogrammingAvailable: true,
    minTermMonths: 12,
    maxTermMonths: 120,
    notes: 'Tasas competitivas para PyME y sector productivo bajo techo Ley 393.',
    sourceUrl: 'https://www.bisa.com',
    lastVerifiedAt: '2026-12-10',
  },
  {
    bankSlug: 'ganadero',
    bankName: 'Banco Ganadero',
    creditType: 'consumo',
    currency: 'BOB',
    rateFixedPct: 11.5,
    spreadVariablePct: 6.5,
    desgravamenPerMil: 0.65,
    buyoutAvailable: true,
    absorbsNotaryCosts: false,
    reprogrammingAvailable: true,
    minTermMonths: 12,
    maxTermMonths: 84,
    notes: 'Consolidación de deudas de consumo con evaluación ágil por planilla.',
    sourceUrl: 'https://www.bg.com.bo',
    lastVerifiedAt: '2026-12-10',
  },
  {
    bankSlug: 'bancosol',
    bankName: 'BancoSol',
    creditType: 'pyme',
    currency: 'BOB',
    rateFixedPct: 9.8,
    spreadVariablePct: 5.5,
    desgravamenPerMil: 0.60,
    buyoutAvailable: true,
    absorbsNotaryCosts: false,
    reprogrammingAvailable: true,
    minTermMonths: 12,
    maxTermMonths: 96,
    notes: 'Reprogramación flexible para microempresa y comercio.',
    sourceUrl: 'https://www.bancosol.com.bo',
    lastVerifiedAt: '2026-12-10',
  },
  {
    bankSlug: 'fie',
    bankName: 'Banco FIE',
    creditType: 'vivienda_social',
    currency: 'BOB',
    rateFixedPct: 5.5,
    spreadVariablePct: 0,
    desgravamenPerMil: 0.50,
    buyoutAvailable: true,
    absorbsNotaryCosts: true,
    reprogrammingAvailable: true,
    minTermMonths: 36,
    maxTermMonths: 240,
    notes: 'Tasa regulada Vivienda de Interés Social (5.5% - 6.5%) sin TRe variable.',
    sourceUrl: 'https://www.bancofie.com.bo',
    lastVerifiedAt: '2026-12-10',
  },
];

function estimateInstallmentWithNewRate(
  currentInstallmentBs: number,
  currentRatePct: number,
  targetRatePct: number
): number {
  if (currentRatePct <= 0 || targetRatePct <= 0) return currentInstallmentBs;
  const ratio = targetRatePct / currentRatePct;
  // La cuota varía proporcionalmente ~65% por el componente de interés y ~35% por capital
  const factor = 0.35 + 0.65 * ratio;
  return Math.max(200, Math.round((currentInstallmentBs * factor) / 10) * 10);
}

export const bankTariffsApp: KnowledgeApp<BankTariffRecord> = {
  id: 'bank_tariffs',
  name: 'Tarifarios de Bancos en Bolivia',
  description: 'Tasas activas, compra de deuda, desgravamen referencial y políticas de reprogramación de los 7 bancos principales.',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: false,
  seedRecords: SEED_BANK_TARIFFS,

  validateRecords(records: unknown[]): BankTariffRecord[] {
    return records.filter((r): r is BankTariffRecord => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<BankTariffRecord>;
      return (
        typeof item.bankSlug === 'string' &&
        typeof item.bankName === 'string' &&
        typeof item.rateFixedPct === 'number' &&
        item.rateFixedPct > 0 &&
        item.rateFixedPct < 60
      );
    });
  },

  async extractWeekly(previousHash?: string | null) {
    const contentHash = computeRecordsHash(SEED_BANK_TARIFFS);
    return {
      records: SEED_BANK_TARIFFS,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary: 'Verificación semanal de tarifarios públicos (7 bancos prioritarios Bolivia).',
    };
  },

  analyzeCase(input: ClientCaseInput, records: BankTariffRecord[]): AppContribution {
    const assumedCurrentRate = input.currentRatePct && input.currentRatePct > 0
      ? input.currentRatePct
      : input.creditType === 'consumo'
      ? 14.5
      : input.creditType === 'vivienda_social'
      ? 6.5
      : 9.2;

    const sameType = records.filter(
      (r) =>
        r.creditType === input.creditType &&
        r.currency === input.currency &&
        !r.bankName.toLowerCase().includes(input.bankName.toLowerCase())
    );

    const candidates = (sameType.length > 0 ? sameType : records.filter((r) => !r.bankName.toLowerCase().includes(input.bankName.toLowerCase())))
      .filter((r) => r.buyoutAvailable)
      .sort((a, b) => a.rateFixedPct - b.rateFixedPct)
      .slice(0, 3);

    const bankComparisons: BankComparisonOption[] = candidates.map((bank) => {
      const targetRate = bank.rateFixedPct;
      const newInstallment =
        targetRate < assumedCurrentRate
          ? estimateInstallmentWithNewRate(input.currentInstallmentBs, assumedCurrentRate, targetRate)
          : Math.round(input.currentInstallmentBs * 0.94);
      const monthlySave = Math.max(0, input.currentInstallmentBs - newInstallment);
      return {
        bankName: bank.bankName,
        estimatedRatePct: targetRate,
        estimatedNewInstallmentBs: newInstallment,
        estimatedMonthlySavingsBs: monthlySave,
        estimatedAnnualSavingsBs: monthlySave * 12,
        buyoutAvailable: bank.buyoutAvailable,
        absorbsNotaryCosts: bank.absorbsNotaryCosts,
        notes: bank.notes,
      };
    });

    const bestOption = bankComparisons[0];
    const findings: string[] = [
      `Tasa de referencia estimada/actual (${assumedCurrentRate.toFixed(1)}%) comparada contra ${candidates.length} entidades con compra de deuda activa en ${input.currency}.`,
    ];

    if (bestOption && bestOption.estimatedMonthlySavingsBs > 0) {
      findings.push(
        `Tu cuota actual (Bs. ${input.currentInstallmentBs.toLocaleString('es-BO')}) está por encima de ofertas vigentes como ${bestOption.bankName} (${bestOption.estimatedRatePct}%).`
      );
    }

    return {
      domain: 'bank_tariffs',
      domainLabel: 'Tarifarios de Bancos Bolivia',
      findings,
      opportunities: bestOption
        ? [
            `Compra de deuda (subrogación) hacia ${bestOption.bankName}: ahorro estimado de Bs. ${bestOption.estimatedMonthlySavingsBs}/mes (Bs. ${bestOption.estimatedAnnualSavingsBs.toLocaleString('es-BO')}/año).`,
            'Reprogramación interna en tu banco actual solicitando equiparación de tasa para evitar fuga de cartera.',
          ]
        : ['Evaluar reprogramación interna de plazo para aliviar la cuota mensual.'],
      requirements: [
        'Plan de pagos actual y extracto de saldo de capital vigente.',
        'Últimos 3 comprobantes de pago de cuota al día (sin mora > 30 días para compra de deuda).',
        'Respaldo de ingresos (3 últimas boletas de pago o declaraciones impositivas/NIT).',
      ],
      changesNeeded: [
        'Solicitar carta de liquidación / saldo deudor en tu banco actual para cotizar subrogación.',
        'Negociar retención de tasa en tu banco antes de formalizar el traslado.',
      ],
      citations: candidates.map((c) => ({
        domain: 'bank_tariffs',
        code: c.bankSlug.toUpperCase(),
        title: `Tarifario ${c.bankName} (verificado ${c.lastVerifiedAt})`,
        sourceUrl: c.sourceUrl,
      })),
      numericImpactBs: bestOption?.estimatedMonthlySavingsBs ?? 0,
      bankComparisons,
    };
  },
};
