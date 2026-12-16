import { NextResponse } from 'next/server';
import type { ClientCaseInput } from '@/lib/kb/core/types';
import { generateClientProposal } from '@/lib/kb/proposalEngine';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<ClientCaseInput>;

    const installment = Number(body.currentInstallmentBs);
    if (!Number.isFinite(installment) || installment < 100) {
      return NextResponse.json(
        { error: 'Ingresa una cuota mensual válida en Bs. (mínimo 100).' },
        { status: 400 }
      );
    }

    const input: ClientCaseInput = {
      bankName: body.bankName?.trim() || 'Banco actual',
      creditType: body.creditType || 'vivienda',
      currency: body.currency === 'USD' ? 'USD' : 'BOB',
      currentInstallmentBs: installment,
      currentRatePct:
        body.currentRatePct && Number(body.currentRatePct) > 0
          ? Number(body.currentRatePct)
          : undefined,
      remainingMonths:
        body.remainingMonths && Number(body.remainingMonths) > 0
          ? Number(body.remainingMonths)
          : undefined,
      balanceBs:
        body.balanceBs && Number(body.balanceBs) > 0
          ? Number(body.balanceBs)
          : undefined,
      insuranceMonthlyBs:
        body.insuranceMonthlyBs && Number(body.insuranceMonthlyBs) > 0
          ? Number(body.insuranceMonthlyBs)
          : undefined,
      symptom: body.symptom?.trim() || 'cuota_subio',
      notes: body.notes?.trim(),
    };

    const proposal = await generateClientProposal(input);

    return NextResponse.json({
      ok: true,
      proposal,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error generando propuesta' },
      { status: 500 }
    );
  }
}
