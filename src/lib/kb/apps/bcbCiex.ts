import { computeRecordsHash } from '@/lib/kb/core/store';
import type { AppContribution, ClientCaseInput, KnowledgeApp } from '@/lib/kb/core/types';
import { readTreStore } from '@/lib/treStore';

export interface BcbCiexRecord {
  period: string;
  treMnPct: number;
  treMePct: number;
  treUfvPct: number;
  ciexRuleSummary: string;
  impactOnCredit: string;
  sourceUrl: string;
}

const SEED_BCB_CIEX: BcbCiexRecord[] = [
  {
    period: '2026-12',
    treMnPct: 2.98,
    treMePct: 2.15,
    treUfvPct: 1.85,
    ciexRuleSummary:
      'Regulación BCB sobre operaciones CIEX (Cámara de Compensación y Liquidación) y encaje legal en MN/ME que determina el costo de fondeo interbancario.',
    impactOnCredit:
      'En créditos a tasa variable (TRe + Spread), el banco solo puede ajustar la cuota en la fecha pactada y en exacta proporción a la variación de la TRe publicada por el BCB.',
    sourceUrl: 'https://www.bcb.gob.bo',
  },
];

export const bcbCiexApp: KnowledgeApp<BcbCiexRecord> = {
  id: 'bcb_ciex',
  name: 'Normativa BCB y CIEX (TRe)',
  description: 'Serie oficial de Tasa de Referencia (TRe) del BCB y normativa operativa hacia bancos y CIEX.',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: true,
  seedRecords: SEED_BCB_CIEX,

  validateRecords(records: unknown[]): BcbCiexRecord[] {
    return records.filter((r): r is BcbCiexRecord => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<BcbCiexRecord>;
      return (
        typeof item.period === 'string' &&
        typeof item.treMnPct === 'number' &&
        item.treMnPct >= 0 &&
        item.treMnPct < 30
      );
    });
  },

  async extractWeekly(previousHash?: string | null) {
    const treStore = readTreStore();
    const latest = treStore.entries[0];
    const records: BcbCiexRecord[] = latest
      ? [
          {
            period: latest.period,
            treMnPct: latest.tre_mn,
            treMePct: latest.tre_me,
            treUfvPct: latest.tre_ufv,
            ciexRuleSummary: SEED_BCB_CIEX[0].ciexRuleSummary,
            impactOnCredit: SEED_BCB_CIEX[0].impactOnCredit,
            sourceUrl: 'https://www.bcb.gob.bo',
          },
        ]
      : SEED_BCB_CIEX;

    const contentHash = computeRecordsHash(records);
    return {
      records,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary: `Sincronización semanal con serie TRe BCB (periodo ${records[0].period}) y normativa CIEX.`,
    };
  },

  analyzeCase(input: ClientCaseInput, records: BcbCiexRecord[]): AppContribution {
    const latest = records[0] ?? SEED_BCB_CIEX[0];
    const activeTre = input.currency === 'USD' ? latest.treMePct : latest.treMnPct;

    return {
      domain: 'bcb_ciex',
      domainLabel: 'BCB · TRe y Normativa CIEX',
      findings: [
        `TRe oficial vigente BCB (${latest.period}) en ${input.currency === 'USD' ? 'ME' : 'MN'}: ${activeTre.toFixed(2)}%.`,
        latest.impactOnCredit,
      ],
      opportunities: [
        'Auditar si el spread fijo de tu contrato + la TRe del periodo coincide exactamente con la tasa que te cobra tu boleta actual.',
      ],
      requirements: [
        'Fecha exacta de desembolso de tu crédito y periodicidad de revisión de TRe (mensual, trimestral o anual) según contrato.',
      ],
      changesNeeded: [
        'Si tu crédito pasó de tasa fija a variable (TRe + Spread), comparar la TRe inicial vs. actual para validar simetría del ajuste.',
      ],
      citations: [
        {
          domain: 'bcb_ciex',
          code: `BCB-TRE-${latest.period}`,
          title: `Tasa de Referencia BCB (${latest.period}) & Regulación CIEX`,
          sourceUrl: latest.sourceUrl,
        },
      ],
    };
  },
};
