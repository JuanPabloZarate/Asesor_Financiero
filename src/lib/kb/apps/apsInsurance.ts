import { computeRecordsHash } from '@/lib/kb/core/store';
import type { AppContribution, ClientCaseInput, KnowledgeApp } from '@/lib/kb/core/types';

export interface ApsInsuranceRecord {
  apsNormRef: string;
  insuranceType: 'desgravamen' | 'cesantia' | 'todo_riesgo';
  marketRatePerMil: number;
  calculationBase: 'saldo_insoluto' | 'monto_original';
  allowsExternalEndorsement: boolean;
  summary: string;
  sourceUrl: string;
}

const SEED_APS_INSURANCE: ApsInsuranceRecord[] = [
  {
    apsNormRef: 'APS-DESGRAVAMEN-SALDO',
    insuranceType: 'desgravamen',
    marketRatePerMil: 0.55,
    calculationBase: 'saldo_insoluto',
    allowsExternalEndorsement: true,
    summary:
      'El seguro de desgravamen debe calcularse sobre el saldo insoluto (capital pendiente), no sobre el monto original. El prestatario tiene derecho a endosar una póliza externa más económica.',
    sourceUrl: 'https://www.aps.gob.bo',
  },
  {
    apsNormRef: 'APS-OPCIONALES-CESANTIA',
    insuranceType: 'cesantia',
    marketRatePerMil: 0.35,
    calculationBase: 'saldo_insoluto',
    allowsExternalEndorsement: true,
    summary:
      'Seguros adicionales (cesantía, vida complementario o asistencia) son opcionales salvo pacto expreso de garantía; pueden darse de baja o sustituirse si no son requisito legal.',
    sourceUrl: 'https://www.aps.gob.bo',
  },
];

export const apsInsuranceApp: KnowledgeApp<ApsInsuranceRecord> = {
  id: 'aps_insurance',
  name: 'APS y Seguros Crediticios',
  description: 'Normativa APS sobre seguro de desgravamen sobre saldo insoluto, cesantía y derecho a endoso externo.',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: false,
  seedRecords: SEED_APS_INSURANCE,

  validateRecords(records: unknown[]): ApsInsuranceRecord[] {
    return records.filter((r): r is ApsInsuranceRecord => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<ApsInsuranceRecord>;
      return typeof item.apsNormRef === 'string' && typeof item.marketRatePerMil === 'number';
    });
  },

  async extractWeekly(previousHash?: string | null) {
    const contentHash = computeRecordsHash(SEED_APS_INSURANCE);
    return {
      records: SEED_APS_INSURANCE,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary: 'Revisión semanal de normativa APS para desgravamen y seguros vinculados a créditos.',
    };
  },

  analyzeCase(input: ClientCaseInput, records: ApsInsuranceRecord[]): AppContribution {
    const desgravamen = records.find((r) => r.insuranceType === 'desgravamen') ?? SEED_APS_INSURANCE[0];
    const estimatedInsurance =
      input.insuranceMonthlyBs && input.insuranceMonthlyBs > 0
        ? input.insuranceMonthlyBs
        : Math.round(input.currentInstallmentBs * 0.08);
    const potentialInsuranceSave = Math.max(25, Math.round((estimatedInsurance * 0.35) / 5) * 5);

    const findings: string[] = [
      `[${desgravamen.apsNormRef}] ${desgravamen.summary}`,
      `Referencia de mercado desgravamen: ~${desgravamen.marketRatePerMil}‰ mensual sobre saldo de capital.`,
    ];

    if (input.insuranceMonthlyBs && input.insuranceMonthlyBs > input.currentInstallmentBs * 0.08) {
      findings.push(
        `Tu cargo mensual de seguro (Bs. ${input.insuranceMonthlyBs}) supera el 8% de tu cuota; es altamente probable que incluya seguros opcionales o cálculo sobre monto original.`
      );
    }

    return {
      domain: 'aps_insurance',
      domainLabel: 'APS y Seguros de Crédito',
      findings,
      opportunities: [
        `Endoso de póliza externa o depuración de seguros opcionales: ahorro estimado de ~Bs. ${potentialInsuranceSave}/mes.`,
      ],
      requirements: [
        'Certificado de cobertura o boleta de pago donde figure el monto exacto cobrado por desgravamen/cesantía.',
        'Cotización de póliza externa endosable a favor del banco (si optas por endoso APS).',
      ],
      changesNeeded: [
        'Solicitar la baja escrita de seguros opcionales no obligatorios y evaluar endoso de desgravamen.',
      ],
      citations: records.map((r) => ({
        domain: 'aps_insurance',
        code: r.apsNormRef,
        title: `Normativa APS (${r.insuranceType})`,
        sourceUrl: r.sourceUrl,
      })),
      numericImpactBs: potentialInsuranceSave,
    };
  },
};
