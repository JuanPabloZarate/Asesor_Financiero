import { NextResponse } from 'next/server';
import { getAllDomainSnapshots, runWeeklyExtraction } from '@/lib/kb/core/registry';
import { approveDomainDraft, getIngestionLogs } from '@/lib/kb/core/store';
import type { KbDomainId } from '@/lib/kb/core/types';

export const runtime = 'nodejs';

export async function GET() {
  const domains = getAllDomainSnapshots();
  const logs = getIngestionLogs();

  return NextResponse.json({
    domains,
    logs,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: 'extract' | 'approve';
      domainId?: KbDomainId;
    };

    if (body.action === 'approve' && body.domainId) {
      const approved = approveDomainDraft(body.domainId);
      if (!approved) {
        return NextResponse.json({ error: 'Dominio no encontrado' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, domain: approved });
    }

    const results = await runWeeklyExtraction(body.domainId);
    const domains = getAllDomainSnapshots();
    const logs = getIngestionLogs();

    return NextResponse.json({
      ok: true,
      results,
      domains,
      logs,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error en /api/admin/kb' },
      { status: 500 }
    );
  }
}
