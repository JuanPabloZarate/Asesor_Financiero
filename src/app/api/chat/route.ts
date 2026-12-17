import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  addMessage,
  buildDedupKey,
  createProcessRequest,
  createSession,
  generateSessionCode,
  getLatestSessionByAnonymousId,
  getOrderBySessionId,
  getSessionByCode,
  getSessionById,
  listMessagesBySession,
  updateSession,
  upsertInsight,
} from '@/lib/db';
import { calculateFreeDiagnostic } from '@/lib/diagnostic';
import { analyzeSessionInsight, runChatTurn } from '@/lib/chatEngine';
import { EXPRESS_PRODUCT, EXPRESS_PRODUCT_ID } from '@/data/knowledgeBase';
import type {
  ChatMessage,
  ChatSession,
  DiagnosticInput,
  DiagnosticResult,
  SessionStatus,
} from '@/types';

interface ChatRequestBody {
  action?: 'diagnostic' | 'chat';
  diagnosticInput?: DiagnosticInput;
  sessionId?: string;
  session_id?: string;
  forceNewSession?: boolean;
  anonymousId?: string;
  anonymous_id?: string;
  message?: string;
  optionClicked?: string;
  option_clicked?: string;
  intent?: string;
  quickReplyUsed?: boolean;
  quick_reply_used?: boolean;
  diagnosticContext?: (DiagnosticInput & Partial<DiagnosticResult>) | null;
  diagnostic_context?: (DiagnosticInput & Partial<DiagnosticResult>) | null;
  utm_source?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  isTest?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const { searchParams } = new URL(request.url);
    const isTestFlag =
      body.isTest === true ||
      searchParams.get('test') === '1' ||
      searchParams.get('isTest') === 'true'
        ? true
        : undefined;

    // 1. Free Diagnostic calculation endpoint
    if (body.action === 'diagnostic') {
      if (!body.diagnosticInput) {
        return NextResponse.json(
          { ok: false, error: 'diagnosticInput es requerido para action="diagnostic".' },
          { status: 400 }
        );
      }
      const diagnostic = calculateFreeDiagnostic(body.diagnosticInput);
      try {
        const sid = body.sessionId ?? body.session_id ?? null;
        const aid = body.anonymousId ?? body.anonymous_id ?? null;
        await createProcessRequest({
          source: 'diagnostico',
          type: 'tester_rapido',
          status: 'pendiente',
          session_id: sid,
          bank_name: body.diagnosticInput.bankName ?? null,
          isTest: isTestFlag,
          dedupKey: buildDedupKey([
            sid ?? aid ?? 'anon',
            'tester_rapido',
            body.diagnosticInput.creditType ?? '',
            body.diagnosticInput.currentInstallmentBs,
            body.diagnosticInput.bankName ?? '',
          ]),
          summary: `Tester rápido (${body.diagnosticInput.creditType ?? 'crédito'}): cuota Bs. ${body.diagnosticInput.currentInstallmentBs}, ahorro est. Bs. ${diagnostic.estimatedMonthlySavingsMinBs}-${diagnostic.estimatedMonthlySavingsMaxBs}/mes (${diagnostic.viabilityLabel})`,
        });
      } catch (trackErr) {
        console.warn('[api/chat diagnostic] Could not record process request:', trackErr);
      }
      return NextResponse.json({ ok: true, diagnostic });
    }

    // 2. Chat session resolution / creation
    const requestedSessionId = body.sessionId ?? body.session_id;
    const anonymousId =
      body.anonymousId ?? body.anonymous_id ?? `anon_${crypto.randomUUID()}`;
    const diagnosticContext =
      body.diagnosticContext ?? body.diagnostic_context ?? null;

    let session: ChatSession | null = null;
    if (!body.forceNewSession && requestedSessionId) {
      session = requestedSessionId.startsWith('CH-')
        ? await getSessionByCode(requestedSessionId)
        : await getSessionById(requestedSessionId);
    }

    if (!body.forceNewSession && !session && anonymousId) {
      session = await getLatestSessionByAnonymousId(
        anonymousId,
        EXPRESS_PRODUCT_ID
      );
    }

    if (!session) {
      session = await createSession({
        session_code: generateSessionCode(),
        product_id: EXPRESS_PRODUCT_ID,
        anonymous_id: anonymousId,
        utm_source: body.utm_source ?? null,
        utm_campaign: body.utm_campaign ?? null,
        utm_content: body.utm_content ?? null,
        current_node: 1,
        status: 'exploring',
        drop_off_node: 1,
        diagnostic_context: diagnosticContext,
        isTest: isTestFlag,
      });
    } else {
      const patch: Partial<ChatSession> = {};
      if (diagnosticContext) {
        patch.diagnostic_context = diagnosticContext;
      }
      if (body.utm_source && !session.utm_source) {
        patch.utm_source = body.utm_source;
      }
      if (body.utm_campaign && !session.utm_campaign) {
        patch.utm_campaign = body.utm_campaign;
      }
      if (body.utm_content && !session.utm_content) {
        patch.utm_content = body.utm_content;
      }
      if (Object.keys(patch).length > 0) {
        session = (await updateSession(session.id, patch)) ?? session;
      }
    }

    const history = await listMessagesBySession(session.id);
    const existingOrder = await getOrderBySessionId(session.id);

    const userMessage = (body.message ?? '').trim();
    const optionClicked = body.optionClicked ?? body.option_clicked ?? null;
    const quickReplyUsed = Boolean(
      body.quickReplyUsed ?? body.quick_reply_used ?? false
    );

    // If opening/resuming an existing session with no new message, return stored history
    if (!userMessage && history.length > 0) {
      return NextResponse.json({
        ok: true,
        session,
        messages: history,
        order: existingOrder,
      });
    }

    let savedUserMessage: ChatMessage | null = null;
    if (userMessage) {
      savedUserMessage = await addMessage({
        session_id: session.id,
        role: 'user',
        content: userMessage,
        option_clicked: optionClicked,
        node_at_time: session.current_node,
        quick_reply_used: quickReplyUsed,
        tokens_used: 0,
        latency_ms: 0,
      });
    }

    const startMs = Date.now();
    const reply = await runChatTurn({
      session,
      userMessage: userMessage || 'Hola, quiero revisar la cuota de mi crédito',
      quickReplyUsed: userMessage ? quickReplyUsed : true,
      optionClicked,
      history,
      product: EXPRESS_PRODUCT,
    });
    const latencyMs = Date.now() - startMs;

    const savedAssistantMessage = await addMessage({
      session_id: session.id,
      role: 'assistant',
      content: reply.message,
      options_shown: reply.options,
      node_at_time: reply.next_node,
      quick_reply_used: false,
      tokens_used: reply.tokens_used,
      latency_ms: latencyMs,
    });

    let nextStatus: SessionStatus = session.status;
    if (session.status !== 'paid' && session.status !== 'awaiting_validation') {
      if (reply.next_node === 4 && reply.should_show_qr) {
        nextStatus = 'qr_sent';
      } else if (body.intent === 'objection' || reply.next_node === 3) {
        nextStatus = 'objection';
      } else if (reply.next_node === 6) {
        nextStatus = 'objection';
      }
    }

    const updatedSession =
      (await updateSession(session.id, {
        current_node: reply.next_node,
        drop_off_node: reply.next_node,
        status: nextStatus,
      })) ?? session;

    const updatedMessages = savedUserMessage
      ? [...history, savedUserMessage, savedAssistantMessage]
      : [...history, savedAssistantMessage];

    const insightData = analyzeSessionInsight(updatedSession, updatedMessages);
    await upsertInsight(insightData);

    return NextResponse.json({
      ok: true,
      session: updatedSession,
      reply,
      messages: updatedMessages,
      order: existingOrder,
    });
  } catch (error) {
    console.error('[api/chat] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al procesar el mensaje del chat.' },
      { status: 500 }
    );
  }
}
