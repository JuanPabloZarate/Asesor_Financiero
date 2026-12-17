import { NextRequest, NextResponse } from 'next/server';
import { EXPRESS_PRODUCT } from '@/data/knowledgeBase';
import { requireAdminSession } from '@/lib/adminAuth';
import { parseTreCsv, runTreAudit } from '@/lib/treAudit';
import { readTreStore, saveTreAudit, upsertTreEntries } from '@/lib/treStore';
import type { TreAuditInput, TreEntry } from '@/types';

export async function GET(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const store = readTreStore();
    return NextResponse.json({
      entries: store.entries,
      audits: store.audits,
      expressPriceBs: EXPRESS_PRODUCT.price_bs,
    });
  } catch (error) {
    console.error('[GET /api/admin/tre]', error);
    return NextResponse.json(
      { error: 'Error al cargar la serie histórica TRe.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = requireAdminSession(req);
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    const action = body?.action as string | undefined;

    if (action === 'upsert_entry') {
      const entry = body.entry as Partial<TreEntry> | undefined;
      if (!entry?.period || !/^\d{4}-\d{2}$/.test(entry.period)) {
        return NextResponse.json(
          { error: 'Periodo inválido. Usa formato YYYY-MM.' },
          { status: 400 }
        );
      }

      const tre_mn = Number(entry.tre_mn);
      const tre_me = Number(entry.tre_me ?? tre_mn);
      const tre_ufv = Number(entry.tre_ufv ?? tre_mn);
      if (Number.isNaN(tre_mn) || Number.isNaN(tre_me) || Number.isNaN(tre_ufv)) {
        return NextResponse.json(
          { error: 'Valores de TRe inválidos.' },
          { status: 400 }
        );
      }

      const normalized: TreEntry = {
        period: entry.period,
        tre_mn: Math.round(tre_mn * 100) / 100,
        tre_me: Math.round(tre_me * 100) / 100,
        tre_ufv: Math.round(tre_ufv * 100) / 100,
        published_at: entry.published_at || new Date().toISOString().slice(0, 10),
        source: entry.source?.trim() || 'Carga manual /admin (BCB)',
        verified: Boolean(entry.verified ?? true),
      };

      const store = upsertTreEntries([normalized]);
      return NextResponse.json({
        ok: true,
        entries: store.entries,
        entry: normalized,
      });
    }

    if (action === 'import_csv') {
      const csvText = String(body.csvText || '');
      const parsed = parseTreCsv(csvText);
      if (parsed.length === 0) {
        return NextResponse.json(
          { error: 'No se encontraron filas válidas (formato esperado: YYYY-MM,tre_mn,tre_me,tre_ufv).' },
          { status: 400 }
        );
      }

      const store = upsertTreEntries(parsed);
      return NextResponse.json({
        ok: true,
        importedCount: parsed.length,
        entries: store.entries,
      });
    }

    if (action === 'run_audit') {
      const input = body.input as TreAuditInput | undefined;
      if (
        !input ||
        !input.referencePeriod ||
        !input.previousInstallmentBs ||
        !input.currentInstallmentBs
      ) {
        return NextResponse.json(
          { error: 'Faltan datos obligatorios para ejecutar la auditoría TRe.' },
          { status: 400 }
        );
      }

      const store = readTreStore();
      const audit = runTreAudit(input, store.entries, EXPRESS_PRODUCT.price_bs);
      const shouldSave = Boolean(body.saveAudit);
      const updatedStore = shouldSave ? saveTreAudit(audit) : store;

      return NextResponse.json({
        ok: true,
        audit,
        audits: updatedStore.audits,
      });
    }

    return NextResponse.json({ error: 'Acción no soportada.' }, { status: 400 });
  } catch (error) {
    console.error('[POST /api/admin/tre]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno en /api/admin/tre' },
      { status: 500 }
    );
  }
}
