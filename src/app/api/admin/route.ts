import { NextRequest, NextResponse } from 'next/server';
import {
  addMessage,
  detectIsTestRecord,
  getConversationBySessionId,
  getOrderByCode,
  getOrderById,
  getProcessRequestById,
  getServiceRequestById,
  getServiceRequestBySessionId,
  getSessionById,
  getStorageBackend,
  listConversations,
  listInsights,
  listMessagesBySession,
  listOrders,
  listProcessRequests,
  listServiceRequests,
  listSessions,
  purgeTestRecords,
  updateConversationResolution,
  updateOrder,
  updateProcessRequest,
  updateServiceRequest,
  updateSession,
  upsertInsight,
  upsertProcessRequest,
} from '@/lib/db';
import { requireAdminSession } from '@/lib/adminAuth';
import { analyzeSessionInsight } from '@/lib/chatEngine';
import type {
  ChatNode,
  ConversationResolutionStatus,
  OrderStatus,
  ProcessFunnelSummary,
  ProcessMetricsSummary,
  ProcessRequest,
  ProcessRequestStatus,
  SessionStatus,
} from '@/types';

interface AdminPatchBody {
  orderId?: string;
  order_id?: string;
  orderCode?: string;
  order_code?: string;
  requestId?: string;
  request_id?: string;
  action?:
    | 'approve'
    | 'reject'
    | 'confirm'
    | 'review'
    | 'purge_tests'
    | 'update_conversation';
  status?: OrderStatus | ProcessRequestStatus;
  adminNotes?: string;
  admin_notes?: string;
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

function mapOrderStatusToProcessStatus(status: OrderStatus): ProcessRequestStatus {
  if (status === 'approved') return 'confirmada';
  if (status === 'rejected') return 'rechazada';
  if (status === 'awaiting_validation') return 'en_revision';
  return 'pendiente';
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export async function GET(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const includeTests = searchParams.get('includeTests') === 'true';
    const resolutionStatusParam = searchParams.get(
      'resolutionStatus'
    ) as ConversationResolutionStatus | null;
    const resolutionFilter =
      resolutionStatusParam &&
      VALID_RESOLUTION_STATUSES.includes(resolutionStatusParam)
        ? resolutionStatusParam
        : undefined;

    const [
      allOrders,
      allSessions,
      allInsights,
      storedRequests,
      rawConversations,
      allServiceRequests,
    ] = await Promise.all([
      listOrders(100),
      listSessions(100),
      listInsights(100),
      listProcessRequests(200),
      listConversations({
        requiresAdvisorOnly: true,
        resolutionStatus: resolutionFilter,
        maxItems: 100,
      }),
      listServiceRequests(100),
    ]);

    const testSessionIds = new Set<string>();
    for (const s of allSessions) {
      if (
        detectIsTestRecord({
          isTest: s.isTest,
          customer_name: s.customer_name,
          customer_phone: s.customer_phone,
          anonymous_id: s.anonymous_id,
          utm_source: s.utm_source,
          utm_campaign: s.utm_campaign,
        })
      ) {
        testSessionIds.add(s.id);
      }
    }

    const storedMap = new Map<string, ProcessRequest>(
      storedRequests.map((r) => [r.id, r])
    );

    const allUnifiedRequests: ProcessRequest[] = [];
    const seenSessionIdsForOrders = new Set<string>();

    for (const order of allOrders) {
      seenSessionIdsForOrders.add(order.session_id);
      const reqId = `order_${order.id}`;
      const override = storedMap.get(reqId);
      const mappedStatus = mapOrderStatusToProcessStatus(order.status);
      const isTest =
        testSessionIds.has(order.session_id) ||
        detectIsTestRecord({
          isTest: order.isTest,
          customer_name: order.customer_name,
          customer_phone: order.customer_phone,
          case_description: order.case_description,
          receipt_note: order.receipt_note,
        });

      allUnifiedRequests.push({
        id: reqId,
        source: 'qr_order',
        type: (Number(order.amount_bs) || 0) >= 200 ? 'asesoria_completa' : 'analisis_express',
        status: mappedStatus,
        order_id: order.id,
        order_code: order.order_code,
        session_id: order.session_id,
        customer_name: order.customer_name ?? null,
        customer_phone: order.customer_phone ?? null,
        customer_city: order.customer_city ?? null,
        bank_name: order.bank_name ?? null,
        amount_bs: order.amount_bs,
        summary:
          order.case_description?.trim() ||
          `Solicitud de análisis QR ${order.order_code} (Bs. ${order.amount_bs})`,
        admin_notes: override?.admin_notes ?? order.receipt_note ?? null,
        confirmed_by: order.validated_by ?? override?.confirmed_by ?? null,
        confirmed_at: order.validated_at ?? override?.confirmed_at ?? null,
        isTest,
        dedupKey: order.dedupKey ?? null,
        created_at: order.created_at,
        updated_at: order.updated_at ?? order.created_at,
      });
    }

    const seenSessionIdsForTester = new Set<string>();
    for (const req of storedRequests) {
      if (req.id.startsWith('order_')) continue;
      if (req.session_id) {
        seenSessionIdsForTester.add(req.session_id);
      }
      const isTest =
        (req.session_id ? testSessionIds.has(req.session_id) : false) ||
        detectIsTestRecord({
          isTest: req.isTest,
          customer_name: req.customer_name,
          customer_phone: req.customer_phone,
          summary: req.summary,
        });
      allUnifiedRequests.push({ ...req, isTest });
    }

    for (const session of allSessions) {
      if (session.diagnostic_context && !seenSessionIdsForTester.has(session.id)) {
        const reqId = `session_${session.id}`;
        const override = storedMap.get(reqId);
        if (override) continue;
        const diag = session.diagnostic_context;
        const isTest = testSessionIds.has(session.id);
        allUnifiedRequests.push({
          id: reqId,
          source: 'chat_session',
          type: 'tester_rapido',
          status: seenSessionIdsForOrders.has(session.id) ? 'confirmada' : 'pendiente',
          session_id: session.id,
          session_code: session.session_code,
          customer_name: session.customer_name ?? null,
          customer_phone: session.customer_phone ?? null,
          customer_city: session.customer_city ?? null,
          bank_name: diag.bankName ?? null,
          amount_bs: null,
          summary: `Tester rápido (${diag.creditType ?? 'crédito'}): cuota Bs. ${diag.currentInstallmentBs}${diag.viabilityLabel ? ` · ${diag.viabilityLabel}` : ''}`,
          admin_notes: null,
          confirmed_by: null,
          confirmed_at: null,
          isTest,
          created_at: session.created_at,
          updated_at: session.updated_at,
        });
      }
    }

    allUnifiedRequests.sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    const testCount = allUnifiedRequests.filter((r) => r.isTest).length;
    const unifiedRequests = includeTests
      ? allUnifiedRequests
      : allUnifiedRequests.filter((r) => !r.isTest);

    const sessions = includeTests
      ? allSessions
      : allSessions.filter((s) => !testSessionIds.has(s.id));

    const orders = includeTests
      ? allOrders
      : allOrders.filter(
          (o) =>
            !testSessionIds.has(o.session_id) &&
            !detectIsTestRecord({
              isTest: o.isTest,
              customer_name: o.customer_name,
              customer_phone: o.customer_phone,
              case_description: o.case_description,
              receipt_note: o.receipt_note,
            })
        );

    const visibleSessionIds = new Set(sessions.map((s) => s.id));
    const insights = includeTests
      ? allInsights
      : allInsights.filter((ins) => visibleSessionIds.has(ins.session_id));

    const standaloneArrivals = unifiedRequests.filter(
      (r) => r.source === 'diagnostico' && !r.session_id
    ).length;
    const arrivedCount = sessions.length + standaloneArrivals;
    const testerRequestsCount = unifiedRequests.filter(
      (r) => r.type === 'tester_rapido'
    ).length;
    const analysisRequestsCount = unifiedRequests.filter(
      (r) => r.type === 'analisis_express' || r.type === 'asesoria_completa'
    ).length;
    const pendingConfirmationCount = unifiedRequests.filter(
      (r) => r.status === 'pendiente' || r.status === 'en_revision'
    ).length;
    const confirmedCount = unifiedRequests.filter(
      (r) => r.status === 'confirmada'
    ).length;
    const rejectedCount = unifiedRequests.filter(
      (r) => r.status === 'rechazada'
    ).length;

    const processMetrics: ProcessMetricsSummary = {
      arrivedCount,
      testerRequestsCount,
      analysisRequestsCount,
      pendingConfirmationCount,
      confirmedCount,
      rejectedCount,
      testCount,
    };

    const funnel: ProcessFunnelSummary = {
      arrivedCount,
      testerRequestsCount,
      analysisRequestsCount,
      confirmedCount,
      testerRatePct: pct(testerRequestsCount, arrivedCount),
      analysisRatePct: pct(analysisRequestsCount, arrivedCount),
      confirmedRatePct: pct(confirmedCount, arrivedCount),
      steps: [
        {
          key: 'arrived',
          label: 'Llegaron (Visitas / Sesiones)',
          count: arrivedCount,
          conversionFromStartPct: arrivedCount > 0 ? 100 : 0,
          conversionFromPrevPct: arrivedCount > 0 ? 100 : 0,
        },
        {
          key: 'tester',
          label: 'Solicitaron Tester Rápido',
          count: testerRequestsCount,
          conversionFromStartPct: pct(testerRequestsCount, arrivedCount),
          conversionFromPrevPct: pct(testerRequestsCount, arrivedCount),
        },
        {
          key: 'analysis',
          label: 'Solicitaron Análisis (QR)',
          count: analysisRequestsCount,
          conversionFromStartPct: pct(analysisRequestsCount, arrivedCount),
          conversionFromPrevPct: pct(
            analysisRequestsCount,
            testerRequestsCount || arrivedCount
          ),
        },
        {
          key: 'confirmed',
          label: 'Solicitudes Confirmadas',
          count: confirmedCount,
          conversionFromStartPct: pct(confirmedCount, arrivedCount),
          conversionFromPrevPct: pct(
            confirmedCount,
            analysisRequestsCount || arrivedCount
          ),
        },
      ],
    };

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

    const qualifiedConversations = rawConversations.filter((c) => {
      if (c.requiresAdvisor !== true) return false;
      if (includeTests) return true;
      if (testSessionIds.has(c.sessionId)) return false;
      return !detectIsTestRecord({
        customer_name: c.contactInfo?.name,
        customer_phone: c.contactInfo?.phone,
        anonymous_id: c.anonymousId,
      });
    });

    const serviceRequests = includeTests
      ? allServiceRequests
      : allServiceRequests.filter(
          (r) =>
            !r.isTest &&
            (!r.session_id || !testSessionIds.has(r.session_id)) &&
            !detectIsTestRecord({
              isTest: r.isTest,
              customer_name: r.customer_name,
              customer_phone: r.customer_phone,
              summary: r.summary,
            })
        );

    const advisorQueueStats = {
      totalQualified: qualifiedConversations.length,
      pending: qualifiedConversations.filter(
        (c) => c.resolutionStatus === 'pending'
      ).length,
      inProgress: qualifiedConversations.filter(
        (c) => c.resolutionStatus === 'in_progress'
      ).length,
      resolved: qualifiedConversations.filter(
        (c) => c.resolutionStatus === 'resolved'
      ).length,
      withLinkedRequest: qualifiedConversations.filter((c) =>
        Boolean(c.requestId)
      ).length,
    };

    return NextResponse.json({
      ok: true,
      includeTests,
      testCount,
      orders,
      sessions,
      insights,
      conversations: qualifiedConversations,
      serviceRequests,
      requests: unifiedRequests,
      processMetrics,
      funnel,
      advisorQueueStats,
      stats: {
        storageBackend: getStorageBackend(),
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
        ...processMetrics,
      },
    });
  } catch (error) {
    console.error('[api/admin GET] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener métricas y solicitudes de administración.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const body = (await request.json()) as AdminPatchBody;

    if (body.action === 'purge_tests') {
      const purged = await purgeTestRecords();
      return NextResponse.json({
        ok: true,
        action: 'purge_tests',
        purged,
      });
    }

    // Handle qualified AI conversation resolution updates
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
      if (!existingConv || existingConv.requiresAdvisor !== true) {
        return NextResponse.json(
          {
            ok: false,
            error: 'Conversación calificada para asesoría no encontrada.',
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
          resolvedBy: body.resolvedBy ?? auth.session.sub ?? 'Admin Panel',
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

    const rawRequestId = body.requestId ?? body.request_id;
    const orderId =
      body.orderId ??
      body.order_id ??
      (rawRequestId?.startsWith('order_') ? rawRequestId.slice('order_'.length) : undefined);
    const orderCode = body.orderCode ?? body.order_code;
    const adminNotes = body.adminNotes ?? body.admin_notes;

    const isOrderTarget = Boolean(orderId || orderCode);

    if (isOrderTarget) {
      const isApprove =
        body.action === 'approve' ||
        body.action === 'confirm' ||
        body.status === 'approved' ||
        body.status === 'confirmada';
      const isReject =
        body.action === 'reject' ||
        body.status === 'rejected' ||
        body.status === 'rechazada';
      const isReview =
        body.action === 'review' ||
        body.status === 'awaiting_validation' ||
        body.status === 'en_revision';

      if (!isApprove && !isReject && !isReview) {
        return NextResponse.json(
          {
            ok: false,
            error: 'Acción inválida. Usa action: "approve" | "confirm" | "reject" | "review" | "purge_tests".',
          },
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
      const nextOrderStatus: OrderStatus = isApprove
        ? 'approved'
        : isReject
          ? 'rejected'
          : 'awaiting_validation';

      const updatedOrder =
        (await updateOrder(order.id, {
          status: nextOrderStatus,
          validated_by: body.validatedBy ?? auth.session.sub,
          validated_at: now,
          ...(adminNotes !== undefined ? { receipt_note: adminNotes } : {}),
        })) ?? order;

      if (adminNotes !== undefined) {
        await upsertProcessRequest({
          id: `order_${order.id}`,
          source: 'qr_order',
          type: (Number(order.amount_bs) || 0) >= 200 ? 'asesoria_completa' : 'analisis_express',
          status: mapOrderStatusToProcessStatus(nextOrderStatus),
          order_id: order.id,
          order_code: order.order_code,
          session_id: order.session_id,
          customer_name: order.customer_name ?? null,
          customer_phone: order.customer_phone ?? null,
          customer_city: order.customer_city ?? null,
          bank_name: order.bank_name ?? null,
          amount_bs: order.amount_bs,
          summary: order.case_description ?? `Orden ${order.order_code}`,
          admin_notes: adminNotes,
          confirmed_by: body.validatedBy ?? auth.session.sub,
          confirmed_at: now,
          isTest: order.isTest,
          created_at: order.created_at,
        });
      }

      let updatedSession = null;
      if (isApprove || isReject) {
        updatedSession = await updateSession(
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
      }

      return NextResponse.json({
        ok: true,
        order: updatedOrder,
        session: updatedSession,
      });
    }

    // Non-order ProcessRequest update (tester_rapido, session diagnostic, manual)
    if (!rawRequestId) {
      return NextResponse.json(
        { ok: false, error: 'Se requiere orderId, orderCode o requestId.' },
        { status: 400 }
      );
    }

    let targetStatus: ProcessRequestStatus | undefined;
    if (body.action === 'confirm' || body.action === 'approve') {
      targetStatus = 'confirmada';
    } else if (body.action === 'reject') {
      targetStatus = 'rechazada';
    } else if (body.action === 'review') {
      targetStatus = 'en_revision';
    } else if (
      body.status === 'pendiente' ||
      body.status === 'en_revision' ||
      body.status === 'confirmada' ||
      body.status === 'rechazada'
    ) {
      targetStatus = body.status;
    }

    if (!targetStatus && adminNotes === undefined) {
      return NextResponse.json(
        { ok: false, error: 'Especifica action, status o adminNotes.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const existingReq = await getProcessRequestById(rawRequestId);
    if (existingReq) {
      const updated = await updateProcessRequest(rawRequestId, {
        ...(targetStatus ? { status: targetStatus } : {}),
        ...(adminNotes !== undefined ? { admin_notes: adminNotes } : {}),
        ...(targetStatus === 'confirmada'
          ? { confirmed_by: auth.session.sub, confirmed_at: now }
          : {}),
      });
      return NextResponse.json({ ok: true, request: updated });
    }

    if (rawRequestId.startsWith('session_')) {
      const sessionId = rawRequestId.slice('session_'.length);
      const session = await getSessionById(sessionId);
      if (!session) {
        return NextResponse.json(
          { ok: false, error: 'Solicitud de sesión no encontrada.' },
          { status: 404 }
        );
      }

      const diag = session.diagnostic_context;
      const created = await upsertProcessRequest({
        id: rawRequestId,
        source: 'chat_session',
        type: 'tester_rapido',
        status: targetStatus ?? 'confirmada',
        session_id: session.id,
        session_code: session.session_code,
        customer_name: session.customer_name ?? null,
        customer_phone: session.customer_phone ?? null,
        customer_city: session.customer_city ?? null,
        bank_name: diag?.bankName ?? null,
        amount_bs: null,
        summary: diag
          ? `Tester rápido (${diag.creditType ?? 'crédito'}): cuota Bs. ${diag.currentInstallmentBs}`
          : `Sesión ${session.session_code}`,
        admin_notes: adminNotes ?? null,
        confirmed_by: targetStatus === 'confirmada' ? auth.session.sub : null,
        confirmed_at: targetStatus === 'confirmada' ? now : null,
        isTest: session.isTest,
        created_at: session.created_at,
      });

      return NextResponse.json({ ok: true, request: created });
    }

    return NextResponse.json(
      { ok: false, error: 'Solicitud no encontrada.' },
      { status: 404 }
    );
  } catch (error) {
    console.error('[api/admin PATCH] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al procesar actualización de solicitud.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope') ?? 'tests';
    if (scope !== 'tests') {
      return NextResponse.json(
        { ok: false, error: 'Scope inválido. Usa scope=tests.' },
        { status: 400 }
      );
    }

    const purged = await purgeTestRecords();
    return NextResponse.json({
      ok: true,
      scope: 'tests',
      purged,
    });
  } catch (error) {
    console.error('[api/admin DELETE] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al limpiar registros de prueba.' },
      { status: 500 }
    );
  }
}
