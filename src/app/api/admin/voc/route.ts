import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAuth';
import {
  detectIsTestRecord,
  generateId,
  listInsights,
  listOrders,
  listRecentMessages,
  listSessions,
  listVocEntries,
  upsertVocEntry,
} from '@/lib/db';
import type {
  VocEntry,
  VocSentiment,
  VocSource,
  VocStatus,
} from '@/types';

const VALID_STATUSES: VocStatus[] = ['nuevo', 'en_revision', 'atendido', 'archivado'];
const VALID_SENTIMENTS: VocSentiment[] = ['positivo', 'neutral', 'frustrado'];
const VALID_SOURCES: VocSource[] = ['chat', 'diagnostico', 'orden_qr', 'manual'];

function inferTopic(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('tre') || lower.includes('tasa') || lower.includes('interes')) {
    return 'TRe / Tasa variable';
  }
  if (lower.includes('seguro') || lower.includes('desgravamen')) {
    return 'Seguros / Desgravamen';
  }
  if (lower.includes('asfi') || lower.includes('reclamo') || lower.includes('prm')) {
    return 'Reclamo ASFI / PRM';
  }
  if (lower.includes('reprogram') || lower.includes('cuota') || lower.includes('bajar')) {
    return 'Reprogramación / Cuota';
  }
  if (lower.includes('qr') || lower.includes('pago') || lower.includes('49')) {
    return 'Pago QR / Precio';
  }
  return 'Consulta general';
}

function inferSentiment(text: string): VocSentiment {
  const lower = text.toLowerCase();
  if (
    lower.includes('subio') ||
    lower.includes('subió') ||
    lower.includes('caro') ||
    lower.includes('estafa') ||
    lower.includes('no me hace caso') ||
    lower.includes('molest') ||
    lower.includes('exceso') ||
    lower.includes('problema')
  ) {
    return 'frustrado';
  }
  if (
    lower.includes('gracias') ||
    lower.includes('excelente') ||
    lower.includes('quiero') ||
    lower.includes('listo') ||
    lower.includes('perfecto')
  ) {
    return 'positivo';
  }
  return 'neutral';
}

async function buildAggregatedVocEntries(): Promise<VocEntry[]> {
  const [storedEntries, messages, sessions, insights, orders] = await Promise.all([
    listVocEntries(200),
    listRecentMessages(200),
    listSessions(100),
    listInsights(100),
    listOrders(100),
  ]);

  const storedMap = new Map<string, VocEntry>(storedEntries.map((e) => [e.id, e]));
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const insightBySession = new Map(insights.map((i) => [i.session_id, i]));

  const combined = new Map<string, VocEntry>();

  // 1. Stored entries first (includes manual entries and previously triaged aggregated entries)
  for (const entry of storedEntries) {
    combined.set(entry.id, entry);
  }

  // 2. Client messages from chat
  for (const msg of messages) {
    if (msg.role !== 'user') continue;
    const text = msg.content.trim();
    if (!text) continue;

    const id = `voc_msg_${msg.id}`;
    if (combined.has(id)) continue;

    const session = sessionMap.get(msg.session_id);
    const insight = insightBySession.get(msg.session_id);
    const topic =
      insight?.main_objection && insight.main_objection !== 'ninguna'
        ? insight.main_objection
        : inferTopic(text);

    combined.set(id, {
      id,
      source: 'chat',
      session_id: msg.session_id,
      order_id: null,
      customer_name: session?.customer_name ?? null,
      customer_phone: session?.customer_phone ?? null,
      bank_name: session?.diagnostic_context?.bankName ?? null,
      message: text,
      topic,
      sentiment: insight?.sentiment ?? inferSentiment(text),
      status: 'nuevo',
      tags: [
        'chat',
        ...(msg.quick_reply_used ? ['quick-reply'] : ['texto-libre']),
        ...(insight?.intent_detected ? [insight.intent_detected] : []),
      ],
      admin_notes: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: msg.created_at,
      updated_at: msg.created_at,
    });
  }

  // 3. Orders with case_description or receipt_note
  for (const order of orders) {
    const parts = [order.case_description?.trim(), order.receipt_note?.trim()].filter(
      Boolean
    );
    if (parts.length === 0) continue;

    const id = `voc_order_${order.id}`;
    if (combined.has(id)) continue;

    const message = parts.join(' | Nota: ');
    combined.set(id, {
      id,
      source: 'orden_qr',
      session_id: order.session_id,
      order_id: order.id,
      customer_name: order.customer_name ?? null,
      customer_phone: order.customer_phone ?? null,
      bank_name: order.bank_name ?? null,
      message,
      topic: inferTopic(message),
      sentiment: inferSentiment(message),
      status: 'nuevo',
      tags: ['orden-qr', order.order_code, ...(order.bank_name ? [order.bank_name] : [])],
      admin_notes: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: order.created_at,
      updated_at: order.updated_at ?? order.created_at,
    });
  }

  // 4. Diagnostic contexts on sessions
  for (const session of sessions) {
    const diag = session.diagnostic_context;
    if (!diag) continue;

    const id = `voc_diag_${session.id}`;
    if (combined.has(id)) continue;

    const message = `Diagnóstico (${diag.creditType ?? 'crédito'}): cuota Bs. ${diag.currentInstallmentBs}${
      diag.increaseAmountBs ? `, alza Bs. ${diag.increaseAmountBs}` : ''
    }${diag.hasInsuranceIncrease ? ', reporta alza de seguro' : ''}.`;

    combined.set(id, {
      id,
      source: 'diagnostico',
      session_id: session.id,
      order_id: null,
      customer_name: session.customer_name ?? null,
      customer_phone: session.customer_phone ?? null,
      bank_name: diag.bankName ?? null,
      message,
      topic: diag.hasInsuranceIncrease ? 'Seguros / Desgravamen' : 'Diagnóstico de Cuota',
      sentiment: diag.viability === 'alta' ? 'frustrado' : 'neutral',
      status: 'nuevo',
      tags: [
        'diagnostico',
        ...(diag.creditType ? [diag.creditType] : []),
        ...(diag.bankName ? [diag.bankName] : []),
      ],
      admin_notes: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: session.created_at,
      updated_at: session.updated_at,
    });
  }

  // Ensure storedMap overrides always win if somehow missed
  for (const [id, stored] of storedMap.entries()) {
    combined.set(id, stored);
  }

  return Array.from(combined.values())
    .map((entry) => ({
      ...entry,
      isTest:
        entry.isTest === true ||
        detectIsTestRecord({
          isTest: entry.isTest,
          customer_name: entry.customer_name,
          customer_phone: entry.customer_phone,
          message: entry.message,
          tags: entry.tags,
        }),
    }))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function GET(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const rawEntries = await buildAggregatedVocEntries();

    const { searchParams } = new URL(request.url);
    const includeTests = searchParams.get('includeTests') === 'true';
    const testCount = rawEntries.filter((e) => e.isTest).length;
    const allEntries = includeTests
      ? rawEntries
      : rawEntries.filter((e) => !e.isTest);

    const statusFilter = searchParams.get('status') as VocStatus | null;
    const sentimentFilter = searchParams.get('sentiment') as VocSentiment | null;
    const sourceFilter = searchParams.get('source') as VocSource | null;
    const queryText = searchParams.get('q')?.trim().toLowerCase() ?? '';

    const entries = allEntries.filter((entry) => {
      if (statusFilter && entry.status !== statusFilter) return false;
      if (sentimentFilter && entry.sentiment !== sentimentFilter) return false;
      if (sourceFilter && entry.source !== sourceFilter) return false;
      if (queryText) {
        const haystack = `${entry.message} ${entry.topic} ${entry.customer_name ?? ''} ${entry.bank_name ?? ''} ${entry.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(queryText)) return false;
      }
      return true;
    });

    const byStatus: Record<VocStatus, number> = {
      nuevo: 0,
      en_revision: 0,
      atendido: 0,
      archivado: 0,
    };
    const bySentiment: Record<VocSentiment, number> = {
      positivo: 0,
      neutral: 0,
      frustrado: 0,
    };
    const bySource: Record<VocSource, number> = {
      chat: 0,
      diagnostico: 0,
      orden_qr: 0,
      manual: 0,
    };
    const topicMap = new Map<string, number>();

    for (const e of allEntries) {
      if (e.status in byStatus) byStatus[e.status] += 1;
      if (e.sentiment in bySentiment) bySentiment[e.sentiment] += 1;
      if (e.source in bySource) bySource[e.source] += 1;
      topicMap.set(e.topic, (topicMap.get(e.topic) ?? 0) + 1);
    }

    const topTopics = Array.from(topicMap.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      ok: true,
      includeTests,
      testCount,
      entries,
      stats: {
        total: allEntries.length,
        ...byStatus,
        bySentiment,
        bySource,
        topTopics,
      },
    });
  } catch (error) {
    console.error('[api/admin/voc GET] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener registros de Voz del Cliente.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const body = (await request.json()) as Partial<VocEntry>;
    const message = String(body.message ?? '').trim();
    if (!message) {
      return NextResponse.json(
        { ok: false, error: 'El mensaje o comentario del cliente es obligatorio.' },
        { status: 400 }
      );
    }

    const source = (body.source ?? 'manual') as VocSource;
    const sentiment = (body.sentiment ?? inferSentiment(message)) as VocSentiment;
    const status = (body.status ?? 'nuevo') as VocStatus;

    if (!VALID_SOURCES.includes(source)) {
      return NextResponse.json({ ok: false, error: 'Fuente inválida.' }, { status: 400 });
    }
    if (!VALID_SENTIMENTS.includes(sentiment)) {
      return NextResponse.json({ ok: false, error: 'Sentimiento inválido.' }, { status: 400 });
    }
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ ok: false, error: 'Estado inválido.' }, { status: 400 });
    }

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : [];

    const entry = await upsertVocEntry({
      id: `voc_${generateId()}`,
      source,
      session_id: body.session_id ?? null,
      order_id: body.order_id ?? null,
      customer_name: body.customer_name?.trim() || null,
      customer_phone: body.customer_phone?.trim() || null,
      bank_name: body.bank_name?.trim() || null,
      message,
      topic: body.topic?.trim() || inferTopic(message),
      sentiment,
      status,
      tags,
      admin_notes: body.admin_notes?.trim() || null,
      reviewed_by: status !== 'nuevo' ? auth.session.sub : null,
      reviewed_at: status !== 'nuevo' ? new Date().toISOString() : null,
    });

    return NextResponse.json({ ok: true, entry }, { status: 201 });
  } catch (error) {
    console.error('[api/admin/voc POST] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al registrar Voz del Cliente.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const body = (await request.json()) as Partial<VocEntry> & { id?: string };
    const id = String(body.id ?? '').trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'El id del registro VoC es obligatorio.' },
        { status: 400 }
      );
    }

    if (body.status && !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json({ ok: false, error: 'Estado inválido.' }, { status: 400 });
    }
    if (body.sentiment && !VALID_SENTIMENTS.includes(body.sentiment)) {
      return NextResponse.json({ ok: false, error: 'Sentimiento inválido.' }, { status: 400 });
    }

    const allEntries = await buildAggregatedVocEntries();
    const existing = allEntries.find((e) => e.id === id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: 'Registro de Voz del Cliente no encontrado.' },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const nextStatus = body.status ?? existing.status;
    const updated = await upsertVocEntry({
      ...existing,
      ...(body.topic !== undefined ? { topic: String(body.topic).trim() } : {}),
      ...(body.sentiment !== undefined ? { sentiment: body.sentiment } : {}),
      status: nextStatus,
      ...(body.tags !== undefined && Array.isArray(body.tags)
        ? { tags: body.tags.map((t) => String(t).trim()).filter(Boolean) }
        : {}),
      ...(body.admin_notes !== undefined
        ? { admin_notes: body.admin_notes ? String(body.admin_notes).trim() : null }
        : {}),
      reviewed_by: auth.session.sub,
      reviewed_at: now,
    });

    return NextResponse.json({ ok: true, entry: updated });
  } catch (error) {
    console.error('[api/admin/voc PATCH] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al actualizar Voz del Cliente.' },
      { status: 500 }
    );
  }
}
