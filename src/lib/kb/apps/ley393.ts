import { computeRecordsHash } from '@/lib/kb/core/store';
import type { AppContribution, ClientCaseInput, KnowledgeApp } from '@/lib/kb/core/types';

export interface Ley393Record {
  articleRef: string;
  sector: 'vivienda_social' | 'productivo_pyme' | 'general';
  maxRateCapPct?: number;
  protectionRule: string;
  effectiveFrom: string;
  sourceUrl: string;
}

const SEED_LEY_393: Ley393Record[] = [
  {
    articleRef: 'Ley 393 · Art. 59-67',
    sector: 'vivienda_social',
    maxRateCapPct: 6.5,
    protectionRule:
      'Los créditos de Vivienda de Interés Social están sujetos a tasas máximas fijadas por Decreto Supremo (5.5%, 6.0% y 6.5% según valor de inmueble).',
    effectiveFrom: '2013-08-21',
    sourceUrl: 'https://www.asfi.gob.bo',
  },
  {
    articleRef: 'Ley 393 · Art. 59 (Productivo)',
    sector: 'productivo_pyme',
    maxRateCapPct: 11.5,
    protectionRule:
      'Los créditos destinados al sector productivo (micro, pequeña, mediana empresa) cuentan con topes máximos de tasa anual (6% a 11.5% según tamaño de unidad económica).',
    effectiveFrom: '2013-08-21',
    sourceUrl: 'https://www.asfi.gob.bo',
  },
  {
    articleRef: 'Ley 393 · Art. 74-77',
    sector: 'general',
    protectionRule:
      'Derecho irrenunciable del consumidor financiero a recibir información transparente sobre el costo efectivo total (TEA), seguros y condiciones de prepago sin penalidad injustificada.',
    effectiveFrom: '2013-08-21',
    sourceUrl: 'https://www.asfi.gob.bo',
  },
];

export const ley393App: KnowledgeApp<Ley393Record> = {
  id: 'ley_393',
  name: 'Ley N° 393 de Servicios Financieros',
  description: 'Techos legales de tasas de interés por sector, función social del crédito y derechos del prestatario.',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: false,
  seedRecords: SEED_LEY_393,

  validateRecords(records: unknown[]): Ley393Record[] {
    return records.filter((r): r is Ley393Record => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<Ley393Record>;
      return typeof item.articleRef === 'string' && typeof item.protectionRule === 'string';
    });
  },

  async extractWeekly(previousHash?: string | null) {
    const contentHash = computeRecordsHash(SEED_LEY_393);
    return {
      records: SEED_LEY_393,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary: 'Verificación semanal de techos de tasa y reglamentos de la Ley N° 393.',
    };
  },

  analyzeCase(input: ClientCaseInput, records: Ley393Record[]): AppContribution {
    const matched = records.filter((r) => {
      if (input.creditType === 'vivienda_social') return r.sector === 'vivienda_social' || r.sector === 'general';
      if (input.creditType === 'pyme') return r.sector === 'productivo_pyme' || r.sector === 'general';
      return r.sector === 'general';
    });

    const findings: string[] = matched.map((m) => `[${m.articleRef}] ${m.protectionRule}`);
    const changesNeeded: string[] = [];

    const capRecord = matched.find((m) => typeof m.maxRateCapPct === 'number');
    if (capRecord?.maxRateCapPct && input.currentRatePct && input.currentRatePct > capRecord.maxRateCapPct) {
      findings.push(
        `ALERTA LEGAL: Tu tasa actual (${input.currentRatePct}%) supera el techo referencial de ${capRecord.maxRateCapPct}% bajo ${capRecord.articleRef}.`
      );
      changesNeeded.push(
        `Solicitar recategorización o ajuste inmediato de tasa al tope legal (${capRecord.maxRateCapPct}%) amparado en la Ley N° 393.`
      );
    }

    return {
      domain: 'ley_393',
      domainLabel: 'Ley N° 393 de Servicios Financieros',
      findings,
      opportunities: [
        'Exigir la Tasa Efectiva Activa (TEA) real desglosada y verificar si tu crédito califica como productivo o vivienda social.',
      ],
      requirements: [
        'Verificación del destino del crédito declarado en tu contrato (Vivienda Social / Productivo / Consumo).',
      ],
      changesNeeded:
        changesNeeded.length > 0
          ? changesNeeded
          : ['Confirmar que el contrato refleje correctamente la categoría del crédito para acceder a tasas reguladas si aplica.'],
      citations: matched.map((m) => ({
        domain: 'ley_393',
        code: m.articleRef,
        title: `Ley 393 (${m.sector})`,
        sourceUrl: m.sourceUrl,
      })),
    };
  },
};
