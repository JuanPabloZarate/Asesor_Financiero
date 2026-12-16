import { KNOWLEDGE_APPS } from '@/lib/kb/core/registry';
import { getDomainSnapshot } from '@/lib/kb/core/store';
import type {
  AppContribution,
  BankComparisonOption,
  ClientCaseInput,
  ClientProposalReport,
  KbCitation,
} from '@/lib/kb/core/types';
import { synthesizeProposalWithGemini } from '@/lib/kb/geminiSynthesizer';

export async function generateClientProposal(
  input: ClientCaseInput
): Promise<ClientProposalReport> {
  const startedAt = Date.now();

  // Etapa 1: Consultar en paralelo las 6 Mini-Aplicaciones con datos publicados
  const contributions: AppContribution[] = KNOWLEDGE_APPS.map((app) => {
    const snapshot = getDomainSnapshot(app.id, app.name, app.seedRecords);
    const records =
      snapshot.publishedRecords.length > 0 ? snapshot.publishedRecords : app.seedRecords;
    return app.analyzeCase(input, records);
  });

  const bankComparisons: BankComparisonOption[] = contributions.flatMap(
    (c) => c.bankComparisons ?? []
  );

  const bankSavings = bankComparisons[0]?.estimatedMonthlySavingsBs ?? 0;
  const insuranceSavings =
    contributions.find((c) => c.domain === 'aps_insurance')?.numericImpactBs ?? 0;
  const totalMonthlySave = Math.max(50, bankSavings + insuranceSavings);

  const citationsMap = new Map<string, KbCitation>();
  for (const contrib of contributions) {
    for (const cite of contrib.citations) {
      citationsMap.set(`${cite.domain}:${cite.code}`, cite);
    }
  }

  // Etapa 2: Conceptualización y redacción profesional con GEMINI_API_KEY (+ fallback)
  const synthesis = await synthesizeProposalWithGemini({
    input,
    contributions,
    bankComparisons,
    totalMonthlySave,
  });

  return {
    generatedAt: new Date().toISOString(),
    usedGemini: synthesis.usedGemini,
    model: synthesis.model,
    latencyMs: Date.now() - startedAt,
    caseSummary: {
      bankName: input.bankName,
      creditType: input.creditType,
      currency: input.currency,
      currentInstallmentBs: input.currentInstallmentBs,
      currentRatePct: input.currentRatePct,
      estimatedTotalMonthlySavingsBs: totalMonthlySave,
      estimatedTotalAnnualSavingsBs: totalMonthlySave * 12,
    },
    recommendedStrategy: synthesis.recommendedStrategy,
    currentDiagnosis: synthesis.currentDiagnosis,
    bankComparisons,
    whatClientNeeds: synthesis.whatClientNeeds,
    whatNeedsToChange: synthesis.whatNeedsToChange,
    whatsappReadyMessage: synthesis.whatsappReadyMessage,
    prmDraftArgument: synthesis.prmDraftArgument,
    citations: Array.from(citationsMap.values()),
    contributions,
  };
}
