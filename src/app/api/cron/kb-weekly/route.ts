import { NextResponse } from 'next/server';
import { runWeeklyExtraction } from '@/lib/kb/core/registry';
import type { KbDomainId } from '@/lib/kb/core/types';

export const runtime = 'nodejs';

async function handleCron(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const auth = req.headers.get('authorization');
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
  }

  const url = new URL(req.url);
  const domainParam = url.searchParams.get('domain') as KbDomainId | null;

  const results = await runWeeklyExtraction(domainParam ?? undefined);

  return NextResponse.json({
    ok: true,
    executedAt: new Date().toISOString(),
    results,
  });
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}
