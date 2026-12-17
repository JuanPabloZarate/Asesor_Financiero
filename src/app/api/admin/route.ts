import { NextRequest, NextResponse } from 'next/server';
import {
  addMessage,
  getConversationBySessionId,
  getOrderByCode,
  getOrderById,
  getServiceRequestById,
  getServiceRequestBySessionId,
  getStorageBackend,
  listConversations,
  listInsights,
  listMessagesBySession,
  listOrders,
  listServiceRequests,
  listSessions,
  updateConversationResolution,
  updateOrder,
  updateServiceRequest,
  updateSession,
  upsertInsight,
} from '@/lib/db';
import { analyzeSessionInsight } from '@/lib/chatEngine';
import type {
  ChatNode,
  ConversationResolutionStatus,
  SessionStatus,
} from '@/types';

interface AdminPatchBody {
  orderId?: string;
  order_id?: string;
  orderCode?: string;
  order_code?: string;
  action?: 'approve' | 'reject' | 'update_conversation';
  status?: 'approved' | 'rejected';
  validatedBy?: string;
  sessionId?: string;
  conversationId?: string;
  resolutionStatus?: ConversationResolutionStatus;
  resolutionNotes?: string | null;
  resolvedBy?: string | null;
}

const VALID_RESOLUTION_STATUSES: ConversationResolutionStatus[] = [
  'pending',
  'in_progress',
  'resolved',
];

export async function GET(request: NextRequest) {
  try {
    const resolutionStatusParam = request.nextUrl.searchParams.get(
      'resolutionStatus'
    ) as ConversationResolutionStatus | null;

    const resolutionFilter =
      resolutionStatusParam &&
      VALID_RESOLUTION_STATUSES.includes(resolutionStatusParam)
        ? resolutionStatusParam
        : undefined;

    const [orders, sessions, insights, rawConversations, serviceRequests] =
      await Promise.all([
        listOrders(100),
        listSessions(100),
        listInsights(100),
        listConversations({
          requiresAdvisorOnly: true,
          resolutionStatus: resolutionFilter,
          maxItems: 100,
        }),
        listServiceRequests(100),
      ]);

    // Strictly enforce that only worthwhile conversations requiring an advisor are returned
    const conversations = rawConversations.filter(
      (c) => c.requiresAdvisor === true
    );

    const approvedOrders = orders.filter((o) => o.status === 'approved');
    const awaitingValidationOrders = orders.filter(
      (o) => o.status === 'awaiting_validation'
    );
    const pendingOrders = orders.filter(
      (o) => o.status === 'pending' || o.status === 'awaiting_validation'
    );
    const rejectedOrders = orders.filter((o) => o.status === 'rejected');

    const totalRevenueBs = approvedOrders.reduce(
      (sum, o) => sum + (Number(o.amount_bs) || 0),
      0
    );

    const funnelByStatus: Record<SessionStatus, number> = {
      exploring: 0,
      objection: 0,
      qr_sent: 0,
      awaiting_validation: 0,
      paid: 0,
      abandoned: 0,
    };

    const dropOffByNode: Record<ChatNode, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    };

    const utmMap = new Map<string, { source: string; sessions: number; paid: number }>();

    for (const s of sessions) {
      if (s.status in funnelByStatus) {
        funnelByStatus[s.status] += 1;
      }
      const node = s.drop_off_node ?? s.current_node;
      if (node && node in dropOffByNode) {
        dropOffByNode[node] += 1;
      }

      const source = s.utm_source?.trim() || 'directo';
      const entry = utmMap.get(source) ?? { source, sessions: 0, paid: 0 };
      entry.sessions += 1;
      if (s.status === 'paid') {
        entry.paid += 1;
      }
      utmMap.set(source, entry);
    }

    const objectionCounts = new Map<string, number>();
    const intentCounts = new Map<string, number>();

    for (const ins of insights) {
      objectionCounts.set(
        ins.main_objection,
        (objectionCounts.get(ins.main_objection) ?? 0) + 1
      );
      intentCounts.set(
        ins.intent_detected,
        (intentCounts.get(ins.intent_detected) ?? 0) + 1
      );
    }

    const topObjections = Array.from(objectionCounts.entries())
      .map(([objection, count]) => ({ objection, count }))
      .sort((a, b) => b.count - a.count);

    const topIntents = Array.from(intentCounts.entries())
      .map(([intent, count]) => ({ intent, count }))
      .sort((a, b) => b.count - a.count);

    const utmBreakdown = Array.from(utmMap.values()).sort(
      (a, b) => b.sessions - a.sessions
    );

    const totalSessions = sessions.length;
    const conversionRate =
      totalSessions > 0
        ? Math.round((approvedOrders.length / totalSessions) * 1000) / 10
        : 0;

    const storageBackend = getStorageBackend();

    const advisorQueueStats = {
      totalQualified: conversations.length,
      pending: conversations.filter((c) => c.resolutionStatus === 'pending')
        .length,
      inProgress: conversations.filter(
        (c) => c.resolutionStatus === 'in_progress'
      ).length,
      resolved: conversations.filter((c) => c.resolutionStatus === 'resolved')
        .length,
      withLinkedRequest: conversations.filter((c) => Boolean(c.requestId)).length,
    };

    return NextResponse.json({
      ok: true,
      storageBackend,
      orders,
      sessions,
      insights,
      conversations,
      serviceRequests,
      stats: {
        storageBackend,
        totalSessions,
        totalOrders: orders.length,
        pendingOrdersCount: pendingOrders.length,
        awaitingValidationCount: awaitingValidationOrders.length,
        approvedOrdersCount: approvedOrders.length,
        rejectedOrdersCount: rejectedOrders.length,
        totalRevenueBs,
        conversionRate,
        funnelByStatus,
        dropOffByNode,
        topObjections,
        topIntents,
        utmBreakdown,
        advisorQueueStats,
      },
    });
  } catch (error) {
    console.error('[api/admin GET] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener métricas y órdenes de administración.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as AdminPatchBody;

    // Handle conversation resolution updates
    const targetSessionId = body.sessionId ?? body.conversationId;
    if (
      body.action === 'update_conversation' ||
      (targetSessionId && body.resolutionStatus !== undefined)
    ) {
      if (!targetSessionId) {
        return NextResponse.json(
          { ok: false, error: 'Falta sessionId o conversationId.' },
          { status: 400 }
        );
      }

      if (
        !body.resolutionStatus ||
        !VALID_RESOLUTION_STATUSES.includes(body.resolutionStatus)
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Estado de resolución inválido. Usa "pending", "in_progress" o "resolved".',
          },
          { status: 400 }
        );
      }

      const existingConv = await getConversationBySessionId(targetSessionId);
      if (!existingConv || !existingConv.requiresAdvisor) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Conversación calificada para asesoría no encontrada.',
          },
          { status: 404 }
        );
      }

      const updatedConversation = await updateConversationResolution(
        targetSessionId,
        {
          resolutionStatus: body.resolutionStatus,
          resolutionNotes:
            body.resolutionNotes !== undefined
              ? body.resolutionNotes
              : existingConv.resolutionNotes ?? null,
          resolvedBy: body.resolvedBy ?? 'Admin Panel',
        }
      );

      let updatedRequest = null;
      const linkedRequest = existingConv.requestId
        ? await getServiceRequestById(existingConv.requestId)
        : await getServiceRequestBySessionId(targetSessionId);

      if (linkedRequest) {
        updatedRequest = await updateServiceRequest(linkedRequest.id, {
          status: body.resolutionStatus,
          advisor_notes:
            body.resolutionNotes !== undefined
              ? body.resolutionNotes
              : linkedRequest.advisor_notes ?? null,
        });
      }

      return NextResponse.json({
        ok: true,
        conversation: updatedConversation,
        serviceRequest: updatedRequest,
      });
    }

    // Handle QR order validation
    const orderId = body.orderId ?? body.order_id;
    const orderCode = body.orderCode ?? body.order_code;

    const isApprove =
      body.action === 'approve' || body.status === 'approved';
    const isReject =
      body.action === 'reject' || body.status === 'rejected';

    if (!isApprove && !isReject) {
      return NextResponse.json(
        { ok: false, error: 'Acción inválida. Usa action: "approve", "reject" o "update_conversation".' },
        { status: 400 }
      );
    }

    let order = null;
    if (orderId) {
      order = await getOrderById(orderId);
    } else if (orderCode) {
      order = await getOrderByCode(orderCode);
    }

    if (!order) {
      return NextResponse.json(
        { ok: false, error: 'Orden no encontrada.' },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const updatedOrder =
      (await updateOrder(order.id, {
        status: isApprove ? 'approved' : 'rejected',
        validated_by: body.validatedBy ?? 'admin',
        validated_at: now,
      })) ?? order;

    const updatedSession = await updateSession(
      order.session_id,
      isApprove
        ? {
            status: 'paid',
            current_node: 5,
            drop_off_node: 5,
            closed_at: now,
          }
        : {
            status: 'objection',
            current_node: 4,
            drop_off_node: 4,
          }
    );

    await addMessage({
      session_id: order.session_id,
      role: 'assistant',
      content: isApprove
        ? `✅ ¡Pago confirmado para tu orden ${updatedOrder.order_code}! Ya activamos tu Diagnóstico Express. Un especialista financiero revisará tu caso y te escribirá por WhatsApp en menos de 15 minutos.`
        : `⚠️ No pudimos confirmar el abono de tu orden ${updatedOrder.order_code}. Por favor verifica tu comprobante QR o escríbenos por WhatsApp para ayudarte.`,
      options_shown: isApprove
        ? [
            { label: '¿Qué documentos debo tener listos?', intent: 'resolve_doubt', next_node: 5 },
            { label: 'Ver Asesoría Completa', intent: 'upsell_inquiry', next_node: 5 },
          ]
        : [
            { label: 'Volver a intentar pago QR', intent: 'fast_track_buy', next_node: 4 },
            { label: 'Hablar por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
          ],
      node_at_time: isApprove ? 5 : 4,
      quick_reply_used: false,
      tokens_used: 0,
      latency_ms: 0,
    });

    if (updatedSession) {
      const messages = await listMessagesBySession(updatedSession.id);
      await upsertInsight(analyzeSessionInsight(updatedSession, messages));
    }

    return NextResponse.json({
      ok: true,
      order: updatedOrder,
      session: updatedSession,
    });
  } catch (error) {
    console.error('[api/admin PATCH] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al procesar actualización en administración.' },
      { status: 500 }
    );
  }
}
