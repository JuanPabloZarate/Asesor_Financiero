import type { CreditType, CurrencyType } from '@/types';

export type KbDomainId =
  | 'bank_tariffs'
  | 'asfi_norms'
  | 'ley_393'
  | 'bcb_ciex'
  | 'aps_insurance'
  | 'google_news';

export type KbRecordStatus = 'draft' | 'published' | 'archived';

export interface ClientCaseInput {
  bankName: string;
  creditType: Exclude<CreditType, 'otro'> | 'otro';
  currency: CurrencyType;
  currentInstallmentBs: number;
  currentRatePct?: number;
  remainingMonths?: number;
  balanceBs?: number;
  insuranceMonthlyBs?: number;
  symptom: string;
  notes?: string;
}

export interface KbCitation {
  domain: KbDomainId;
  code: string;
  title: string;
  sourceUrl?: string;
}

export interface BankComparisonOption {
  bankName: string;
  estimatedRatePct: number;
  estimatedNewInstallmentBs: number;
  estimatedMonthlySavingsBs: number;
  estimatedAnnualSavingsBs: number;
  buyoutAvailable: boolean;
  absorbsNotaryCosts: boolean;
  notes: string;
}

export interface AppContribution {
  domain: KbDomainId;
  domainLabel: string;
  findings: string[];
  opportunities: string[];
  requirements: string[];
  changesNeeded: string[];
  citations: KbCitation[];
  numericImpactBs?: number;
  bankComparisons?: BankComparisonOption[];
}

export interface ExtractionResult<TRecord = unknown> {
  records: TRecord[];
  contentHash: string;
  changed: boolean;
  sourceSummary: string;
}

export interface KnowledgeApp<TRecord = unknown> {
  id: KbDomainId;
  name: string;
  description: string;
  schedule: 'weekly' | 'monthly';
  autoPublishOnSafeUpdate: boolean;
  seedRecords: TRecord[];
  validateRecords: (records: unknown[]) => TRecord[];
  extractWeekly: (previousHash?: string | null) => Promise<ExtractionResult<TRecord>>;
  analyzeCase: (input: ClientCaseInput, records: TRecord[]) => AppContribution;
}

export interface KbDomainSnapshot<TRecord = unknown> {
  domainId: KbDomainId;
  name: string;
  status: KbRecordStatus;
  contentHash: string;
  lastCheckedAt: string;
  lastUpdatedAt: string;
  publishedCount: number;
  draftCount: number;
  publishedRecords: TRecord[];
  draftRecords: TRecord[];
  sourceSummary: string;
}

export interface KbIngestionLog {
  id: string;
  domainId: KbDomainId;
  runAt: string;
  changed: boolean;
  status: 'ok' | 'draft_pending' | 'no_changes' | 'error';
  recordsCount: number;
  message: string;
}

export interface ClientProposalReport {
  generatedAt: string;
  usedGemini: boolean;
  model: string;
  latencyMs: number;
  caseSummary: {
    bankName: string;
    creditType: string;
    currency: CurrencyType;
    currentInstallmentBs: number;
    currentRatePct?: number;
    estimatedTotalMonthlySavingsBs: number;
    estimatedTotalAnnualSavingsBs: number;
  };
  recommendedStrategy: {
    title: string;
    pathType: 'compra_deuda' | 'reprogramacion_y_seguro' | 'reclamo_prm_asfi' | 'combinada';
    executiveSummary: string;
  };
  currentDiagnosis: string[];
  bankComparisons: BankComparisonOption[];
  whatClientNeeds: string[];
  whatNeedsToChange: string[];
  whatsappReadyMessage: string;
  prmDraftArgument: string;
  citations: KbCitation[];
  contributions: AppContribution[];
}
