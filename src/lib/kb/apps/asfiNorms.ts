import { computeRecordsHash } from '@/lib/kb/core/store';
import type { AppContribution, ClientCaseInput, KnowledgeApp } from '@/lib/kb/core/types';

export interface AsfiNormRecord {
  normCode: string;
  title: string;
  topic: 'prm' | 'tasas' | 'reprogramacion' | 'transparencia';
  isActive: boolean;
  prmDeadlineDays: number;
  clientRightSummary: string;
  actionTemplate: string;
  sourceUrl: string;
}

const SEED_ASFI_NORMS: AsfiNormRecord[] = [
  {
    normCode: 'RNSF-LIBRO1-TIT3',
    title: 'Reglamento del Consumidor Financiero y Punto de Reclamo (PRM)',
    topic: 'prm',
    isActive: true,
    prmDeadlineDays: 5,
    clientRightSummary:
      'Toda entidad supervisada debe recibir reclamos en su Punto de Reclamo (PRM), entregar código de seguimiento y responder en plazo regulado; ante negativa o silencio procede escalamiento a ASFI.',
    actionTemplate: 'Ingresar carta formal en PRM exigiendo desglose histórico de tasa, TRe y seguros.',
    sourceUrl: 'https://www.asfi.gob.bo',
  },
  {
    normCode: 'ASFI-CIRC-DS5776',
    title: 'Prohibición de alzas unilaterales en créditos suscritos con anterioridad',
    topic: 'tasas',
    isActive: true,
    prmDeadlineDays: 5,
    clientRightSummary:
      'Los créditos vigentes mantienen inalterables sus condiciones pactadas originalmente; todo ajuste de tasa variable (TRe + Spread) debe ser simétrico y notificado previamente.',
    actionTemplate: 'Solicitar verificación de simetría TRe + Spread y restitución de cobros en exceso.',
    sourceUrl: 'https://www.asfi.gob.bo',
  },
  {
    normCode: 'ASFI-REPROG-1670',
    title: 'Prohibición de capitalización de intereses y multas en reprogramaciones',
    topic: 'reprogramacion',
    isActive: true,
    prmDeadlineDays: 10,
    clientRightSummary:
      'Las reprogramaciones y acuerdos de alivio financiero no pueden incluir multas, penalidades ni capitalización indebida de intereses diferidos.',
    actionTemplate: 'Auditar el plan de pagos post-reprogramación para verificar que no exista anatocismo.',
    sourceUrl: 'https://www.asfi.gob.bo',
  },
];

export const asfiNormsApp: KnowledgeApp<AsfiNormRecord> = {
  id: 'asfi_norms',
  name: 'Recopilación de Normas ASFI (RNSF)',
  description: 'Circulares ASFI, derechos del consumidor financiero y plazos obligatorios en Punto de Reclamo (PRM).',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: false,
  seedRecords: SEED_ASFI_NORMS,

  validateRecords(records: unknown[]): AsfiNormRecord[] {
    return records.filter((r): r is AsfiNormRecord => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<AsfiNormRecord>;
      return typeof item.normCode === 'string' && typeof item.title === 'string' && item.isActive === true;
    });
  },

  async extractWeekly(previousHash?: string | null) {
    const contentHash = computeRecordsHash(SEED_ASFI_NORMS);
    return {
      records: SEED_ASFI_NORMS,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary: 'Revisión semanal de normativa RNSF y circulares vigentes ASFI.',
    };
  },

  analyzeCase(input: ClientCaseInput, records: AsfiNormRecord[]): AppContribution {
    const activeNorms = records.filter((n) => n.isActive);
    const prmNorm = activeNorms.find((n) => n.topic === 'prm') ?? activeNorms[0];
    const relevant = activeNorms.filter((n) => {
      if (input.symptom.includes('cuota') || input.symptom.includes('tasa')) {
        return n.topic === 'tasas' || n.topic === 'prm';
      }
      if (input.symptom.includes('reprog') || input.symptom.includes('difer')) {
        return n.topic === 'reprogramacion' || n.topic === 'prm';
      }
      return true;
    });

    return {
      domain: 'asfi_norms',
      domainLabel: 'Normativa ASFI (RNSF)',
      findings: relevant.map((n) => `[${n.normCode}] ${n.clientRightSummary}`),
      opportunities: [
        `Respaldo regulatorio para exigir respuesta escrita en ${prmNorm?.prmDeadlineDays ?? 5} días hábiles vía PRM de ${input.bankName}.`,
        'Posibilidad de escalar sin costo a la Defensoría del Consumidor Financiero de ASFI si el banco no justifica el cálculo.',
      ],
      requirements: [
        'Nota escrita dirigida al Punto de Reclamo (PRM) con número de operación crediticia.',
        'Copia de contrato de préstamo / adenda y último comprobante de pago.',
      ],
      changesNeeded: [
        'Exigir al banco el detalle escrito de cómo se calculó la cuota actual frente a la original.',
      ],
      citations: relevant.map((n) => ({
        domain: 'asfi_norms',
        code: n.normCode,
        title: n.title,
        sourceUrl: n.sourceUrl,
      })),
    };
  },
};
