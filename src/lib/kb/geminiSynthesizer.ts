import { GoogleGenAI } from '@google/genai';
import type {
  AppContribution,
  BankComparisonOption,
  ClientCaseInput,
  ClientProposalReport,
} from '@/lib/kb/core/types';

export interface GeminiProposalSynthesis {
  recommendedStrategy: ClientProposalReport['recommendedStrategy'];
  currentDiagnosis: string[];
  whatClientNeeds: string[];
  whatNeedsToChange: string[];
  whatsappReadyMessage: string;
  prmDraftArgument: string;
  usedGemini: boolean;
  model: string;
}

function buildDeterministicFallback(
  input: ClientCaseInput,
  contributions: AppContribution[],
  bankComparisons: BankComparisonOption[],
  totalMonthlySave: number
): GeminiProposalSynthesis {
  const bestBank = bankComparisons[0];
  const hasBankSavings = Boolean(bestBank && bestBank.estimatedMonthlySavingsBs > 0);
  const pathType: ClientProposalReport['recommendedStrategy']['pathType'] =
    hasBankSavings && input.symptom.includes('cuota')
      ? 'combinada'
      : hasBankSavings
      ? 'compra_deuda'
      : input.symptom.includes('seguro')
      ? 'reprogramacion_y_seguro'
      : 'reclamo_prm_asfi';

  const title =
    pathType === 'combinada'
      ? `Estrategia Combinada: Auditoría PRM/ASFI + Compra de Deuda hacia ${bestBank?.bankName ?? 'mejor banco'}`
      : pathType === 'compra_deuda'
      ? `Compra de Deuda (Subrogación) hacia ${bestBank?.bankName ?? 'entidad con menor tasa'}`
      : pathType === 'reprogramacion_y_seguro'
      ? 'Reprogramación Interna + Endoso de Seguro bajo Norma APS'
      : 'Reclamo Técnico Formal en Punto de Reclamo (PRM) y Escalamiento ASFI';

  const allFindings = contributions.flatMap((c) => c.findings).slice(0, 5);
  const allReqs = Array.from(new Set(contributions.flatMap((c) => c.requirements))).slice(0, 6);
  const allChanges = Array.from(new Set(contributions.flatMap((c) => c.changesNeeded))).slice(0, 6);

  const executiveSummary =
    `Para tu crédito en ${input.bankName} (cuota actual Bs. ${input.currentInstallmentBs.toLocaleString('es-BO')}), detectamos un margen de mejora estimado de hasta Bs. ${totalMonthlySave.toLocaleString('es-BO')}/mes (Bs. ${(totalMonthlySave * 12).toLocaleString('es-BO')}/año) combinando revisión de seguros APS, respaldo normativo ASFI/Ley 393` +
    (bestBank ? ` y alternativa de compra de deuda con ${bestBank.bankName} (${bestBank.estimatedRatePct}%).` : '.');

  const whatsappReadyMessage =
    `Hola, revisamos tu crédito en ${input.bankName} (cuota Bs. ${input.currentInstallmentBs}). ` +
    `Tienes un ahorro potencial de ~Bs. ${totalMonthlySave}/mes. ` +
    (bestBank
      ? `Mejor alternativa de banco: ${bestBank.bankName} (cuota aprox. Bs. ${bestBank.estimatedNewInstallmentBs}). `
      : '') +
    `Pasos: 1) Pedir desglose en PRM, 2) Evaluar endoso de seguro APS, 3) Cotizar traslado/reprogramación.`;

  const prmDraftArgument =
    `Señores Punto de Reclamo (PRM) - ${input.bankName}: Al amparo de la Ley N° 393 de Servicios Financieros, la RNSF de ASFI y normativa APS vigente, solicito el desglose histórico de tasa (TRe + Spread) y primas de seguro sobre saldo insoluto de mi operación, así como la verificación de ajustes aplicados sin notificación previa.`;

  return {
    recommendedStrategy: {
      title,
      pathType,
      executiveSummary,
    },
    currentDiagnosis: allFindings,
    whatClientNeeds: allReqs,
    whatNeedsToChange: allChanges,
    whatsappReadyMessage,
    prmDraftArgument,
    usedGemini: false,
    model: 'deterministic-fallback',
  };
}

export async function synthesizeProposalWithGemini(params: {
  input: ClientCaseInput;
  contributions: AppContribution[];
  bankComparisons: BankComparisonOption[];
  totalMonthlySave: number;
}): Promise<GeminiProposalSynthesis> {
  const { input, contributions, bankComparisons, totalMonthlySave } = params;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return buildDeterministicFallback(input, contributions, bankComparisons, totalMonthlySave);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const modelName = 'gemini-3.8-flash';

    const groundedContext = {
      cliente: input,
      ahorroMensualTotalEstimadoBs: totalMonthlySave,
      comparativaBancos: bankComparisons,
      hallazgosPorMiniApp: contributions.map((c) => ({
        fuente: c.domainLabel,
        hallazgos: c.findings,
        oportunidades: c.opportunities,
        requisitos: c.requirements,
        cambios: c.changesNeeded,
        citas: c.citations.map((ct) => `${ct.code}: ${ct.title}`),
      })),
    };

    const prompt = `Eres un asesor financiero senior especialista en banca y regulación de Bolivia (ASFI, Ley 393, BCB/TRe, APS).
Analiza el caso del cliente usando EXCLUSIVAMENTE los datos verificados del JSON adjunto (no inventes tasas, bancos ni artículos que no estén en el contexto).

Conceptualiza la mejor propuesta práctica y profesional en un JSON con exactamente esta estructura:
{
  "recommendedStrategy": {
    "title": "Título claro de la estrategia recomendada (máx 12 palabras)",
    "pathType": "compra_deuda" | "reprogramacion_y_seguro" | "reclamo_prm_asfi" | "combinada",
    "executiveSummary": "Resumen ejecutivo de 2-3 oraciones explicando qué hacer y cuánto ahorra en Bs."
  },
  "currentDiagnosis": ["3 a 4 puntos claros sobre qué está pasando con su crédito actual"],
  "whatClientNeeds": ["3 a 5 requisitos/documentos concretos que debe reunir el cliente"],
  "whatNeedsToChange": ["3 a 5 cambios o pasos concretos que debe ejecutar (ej. seguro, tasa, banco, PRM)"],
  "whatsappReadyMessage": "Mensaje corto (máx 75 palabras), empático y profesional listo para enviar por WhatsApp al cliente",
  "prmDraftArgument": "Párrafo formal técnico-legal para presentar al Punto de Reclamo (PRM) de su banco citando las normas del contexto"
}

Contexto Verificado:
${JSON.stringify(groundedContext)}`;

    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        temperature: 0.25,
        responseMimeType: 'application/json',
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return buildDeterministicFallback(input, contributions, bankComparisons, totalMonthlySave);
    }

    const parsed = JSON.parse(rawText) as Partial<GeminiProposalSynthesis>;
    if (
      !parsed.recommendedStrategy?.title ||
      !Array.isArray(parsed.currentDiagnosis) ||
      !Array.isArray(parsed.whatClientNeeds) ||
      !Array.isArray(parsed.whatNeedsToChange)
    ) {
      return buildDeterministicFallback(input, contributions, bankComparisons, totalMonthlySave);
    }

    return {
      recommendedStrategy: parsed.recommendedStrategy,
      currentDiagnosis: parsed.currentDiagnosis.slice(0, 5),
      whatClientNeeds: parsed.whatClientNeeds.slice(0, 6),
      whatNeedsToChange: parsed.whatNeedsToChange.slice(0, 6),
      whatsappReadyMessage:
        parsed.whatsappReadyMessage ??
        buildDeterministicFallback(input, contributions, bankComparisons, totalMonthlySave).whatsappReadyMessage,
      prmDraftArgument:
        parsed.prmDraftArgument ??
        buildDeterministicFallback(input, contributions, bankComparisons, totalMonthlySave).prmDraftArgument,
      usedGemini: true,
      model: modelName,
    };
  } catch (err) {
    console.warn('[geminiSynthesizer] Error llamando a Gemini API, usando fallback determinístico:', err);
    return buildDeterministicFallback(input, contributions, bankComparisons, totalMonthlySave);
  }
}
