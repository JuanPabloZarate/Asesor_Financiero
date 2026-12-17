import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  addMessage,
  buildDedupKey,
  countActiveOrdersByProductSlug,
  createOrder,
  createServiceRequest,
  createSession,
  generateOrderCode,
  generateSessionCode,
  getLatestSessionByAnonymousId,
  getOrderByCode,
  getOrderById,
  getOrderBySessionId,
  getServiceRequestByCode,
  getServiceRequestById,
  getServiceRequestBySessionId,
  getSessionById,
  linkRequestToConversation,
  listMessagesBySession,
  updateOrder,
  updateServiceRequest,
  updateSession,
  upsertInsight,
} from '@/lib/db';
import { analyzeSessionInsight } from '@/lib/chatEngine';
import {
  COMPLETE_ADVISORY_PRODUCT_SLUG,
  COURSE_PRODUCT_SLUG,
  COURSE_TOTAL_CUPOS,
  getProductBySlug,
} from '@/data/knowledgeBase';
import type { ChatSession, OrderStatus, ServiceRequestStatus } from '@/types';

interface CreateOrderBody {
  requestType?: 'qr_order' | 'service_request';
  type?: 'qr_order' | 'service_request';
  redirectChannel?: 'whatsapp' | 'qr_order';
  redirect_channel?: 'whatsapp' | 'qr_order';
  sessionId?: string;
  session_id?: string;
  anonymousId?: string;
  anonymous_id?: string;
  productSlug?: string;
  serviceInterest?: string;
  service_interest?: string;
  serviceSlug?: string;
  service_slug?: string;
  customerName?: string;
  customer_name?: string;
  customerPhone?: string;
  customer_phone?: string;
  customerCity?: string;
  customer_city?: string;
  bankName?: string;
  bank_name?: string;
  caseDescription?: string;
  case_description?: string;
  summary?: string;
  quickAnalysis?: string;
  quick_analysis?: string;
  whatsappUrl?: string;
  whatsapp_url?: string;
  paymentPlanFileName?: string;
  payment_plan_file_name?: string;
  paymentPlanFileData?: string;
  payment_plan_file_data?: string;
  initialStatus?: OrderStatus;
  receiptNote?: string;
  receipt_note?: string;
  diagnosticContext?: ChatSession['diagnostic_context'];
  isTest?: boolean;
}

const MAX_PAYMENT_PLAN_DATA_BYTES = 300 * 1024;

interface UpdateOrderBody {
  orderId?: string;
  order_id?: string;
  orderCode?: string;
  order_code?: string;
  requestId?: string;
  request_id?: string;
  requestCode?: string;
  request_code?: string;
  status?: OrderStatus | ServiceRequestStatus;
  advisorNotes?: string;
  advisor_notes?: string;
  receiptNote?: string;
  receipt_note?: string;
  receiptUrl?: string;
  receipt_url?: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get('requestId') ?? searchParams.get('request_id');
    const requestCode =
      searchParams.get('requestCode') ?? searchParams.get('request_code');
    const type = searchParams.get('type');
    const orderCode = searchParams.get('orderCode') ?? searchParams.get('order_code');
    const orderId = searchParams.get('orderId') ?? searchParams.get('order_id');
    const sessionId = searchParams.get('sessionId') ?? searchParams.get('session_id');

    if (requestId || requestCode || (type === 'service_request' && sessionId)) {
      let serviceRequest = null;
      if (requestId) {
        serviceRequest = await getServiceRequestById(requestId);
      } else if (requestCode) {
        serviceRequest = await getServiceRequestByCode(requestCode);
      } else if (sessionId) {
        serviceRequest = await getServiceRequestBySessionId(sessionId);
      }

      if (!serviceRequest) {
        return NextResponse.json(
          { ok: false, error: 'Solicitud de servicio no encontrada.' },
          { status: 404 }
        );
      }

      return NextResponse.json({ ok: true, request: serviceRequest });
    }

    let order = null;
    if (orderId) {
      order = await getOrderById(orderId);
    } else if (orderCode) {
      order = await getOrderByCode(orderCode);
    } else if (sessionId) {
      order = await getOrderBySessionId(sessionId);
    } else {
      return NextResponse.json(
        { ok: false, error: 'Se requiere orderCode, orderId, requestId o sessionId.' },
        { status: 400 }
      );
    }

    if (!order) {
      return NextResponse.json(
        { ok: false, error: 'Orden no encontrada.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, order });
  } catch (error) {
    console.error('[api/orders GET] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al consultar la orden.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateOrderBody;
    const { searchParams } = new URL(request.url);
    const isTestFlag =
      body.isTest === true ||
      searchParams.get('test') === '1' ||
      searchParams.get('isTest') === 'true'
        ? true
        : undefined;

    const customerName = (body.customerName ?? body.customer_name ?? '').trim();
    const customerPhone = (body.customerPhone ?? body.customer_phone ?? '').trim();
    const customerCity = (body.customerCity ?? body.customer_city ?? '').trim() || null;
    const bankName = (body.bankName ?? body.bank_name ?? '').trim() || null;
    const caseDescription =
      (body.caseDescription ?? body.case_description ?? '').trim() || null;
    const requestedSessionId = body.sessionId ?? body.session_id;
    const anonymousId =
      body.anonymousId ?? body.anonymous_id ?? `anon_${crypto.randomUUID()}`;

    const isServiceRequest =
      body.requestType === 'service_request' ||
      body.type === 'service_request' ||
      (body.redirectChannel ?? body.redirect_channel) === 'whatsapp';

    if (isServiceRequest) {
      if (!customerName || !customerPhone) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Nombre y WhatsApp son obligatorios para registrar tu solicitud antes de derivar.',
          },
          { status: 400 }
        );
      }

      const serviceInterest = (
        body.serviceInterest ??
        body.service_interest ??
        body.serviceSlug ??
        body.service_slug ??
        body.productSlug ??
        'Asesoría Financiera Especializada'
      ).trim();

      const serviceSlug =
        (body.serviceSlug ?? body.service_slug ?? body.productSlug ?? '').trim() ||
        null;

      const summary = (
        body.summary ??
        caseDescription ??
        'Solicitud de asesoría especializada derivada desde el chat.'
      ).trim();

      const quickAnalysis =
        (body.quickAnalysis ?? body.quick_analysis ?? '').trim() || null;
      const whatsappUrl =
        (body.whatsappUrl ?? body.whatsapp_url ?? '').trim() || null;

      const serviceRequest = await createServiceRequest({
        session_id: requestedSessionId ?? null,
        anonymous_id: anonymousId,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_city: customerCity,
        bank_name: bankName,
        service_interest: serviceInterest,
        service_slug: serviceSlug,
        summary,
        quick_analysis: quickAnalysis,
        redirect_channel: 'whatsapp',
        whatsapp_url: whatsappUrl,
        status: 'pending',
        advisor_notes: null,
        isTest: isTestFlag,
      });

      let conversation = null;
      if (requestedSessionId) {
        conversation = await linkRequestToConversation(requestedSessionId, {
          requestId: serviceRequest.id,
          serviceInterest,
          contactInfo: {
            name: customerName,
            phone: customerPhone,
            city: customerCity,
            bankName,
          },
          requiresAdvisor: true,
          qualificationReason: `Solicitud especializada registrada (${serviceRequest.request_code}): ${serviceInterest}`,
        });
      }

      return NextResponse.json(
        { ok: true, request: serviceRequest, conversation },
        { status: 201 }
      );
    }

    const paymentPlanFileName =
      (body.paymentPlanFileName ?? body.payment_plan_file_name ?? '').trim() || null;
    const rawFileData = (
      body.paymentPlanFileData ??
      body.payment_plan_file_data ??
      ''
    ).trim();
    const paymentPlanFileData =
      rawFileData &&
      Buffer.byteLength(rawFileData, 'utf8') <= MAX_PAYMENT_PLAN_DATA_BYTES
        ? rawFileData
        : null;
    const initialStatus: OrderStatus =
      body.initialStatus === 'awaiting_validation' ? 'awaiting_validation' : 'pending';
    const receiptNote =
      (body.receiptNote ?? body.receipt_note ?? '').trim() || null;
    const diagnosticContext = body.diagnosticContext ?? null;

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { ok: false, error: 'Nombre y WhatsApp son obligatorios para generar el QR.' },
        { status: 400 }
      );
    }

    const requestedProductSlug = (
      body.productSlug ??
      body.serviceSlug ??
      body.service_slug ??
      ''
    ).trim();
    const targetProduct = getProductBySlug(requestedProductSlug);

    let authoritativeAmountBs = targetProduct.price_bs;
    let appliedTier: 'free' | 'half_off' | 'regular' = 'regular';
    let isFreeSpot = false;

    if (targetProduct.slug === COURSE_PRODUCT_SLUG) {
      const usados = await countActiveOrdersByProductSlug(COURSE_PRODUCT_SLUG);
      if (usados >= COURSE_TOTAL_CUPOS) {
        return NextResponse.json(
          { ok: false, error: 'Cupos agotados para este curso.' },
          { status: 409 }
        );
      }
      if (usados === 0) {
        authoritativeAmountBs = 0;
        appliedTier = 'free';
        isFreeSpot = true;
      } else if (usados >= 1 && usados <= 5) {
        authoritativeAmountBs = 44.5;
        appliedTier = 'half_off';
      } else {
        authoritativeAmountBs = 89;
        appliedTier = 'regular';
      }
    } else if (targetProduct.slug === COMPLETE_ADVISORY_PRODUCT_SLUG) {
      authoritativeAmountBs = 189;
      appliedTier = 'regular';
    }

    const effectiveNode = isFreeSpot
      ? 5
      : initialStatus === 'awaiting_validation'
      ? 5
      : 4;
    const effectiveSessionStatus = isFreeSpot
      ? 'paid'
      : initialStatus === 'awaiting_validation'
      ? 'awaiting_validation'
      : 'qr_sent';

    let session: ChatSession | null = null;
    if (requestedSessionId) {
      session = await getSessionById(requestedSessionId);
    }
    if (!session && anonymousId) {
      session = await getLatestSessionByAnonymousId(
        anonymousId,
        targetProduct.id
      );
    }

    if (!session) {
      session = await createSession({
        session_code: generateSessionCode(),
        product_id: targetProduct.id,
        anonymous_id: anonymousId,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_city: customerCity,
        current_node: effectiveNode,
        status: effectiveSessionStatus,
        drop_off_node: effectiveNode,
        diagnostic_context: diagnosticContext,
        isTest: isTestFlag,
      });
    } else {
      session =
        (await updateSession(session.id, {
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_city: customerCity,
          current_node: effectiveNode,
          drop_off_node: effectiveNode,
          status: session.status === 'paid' ? 'paid' : effectiveSessionStatus,
          diagnostic_context: diagnosticContext ?? session.diagnostic_context,
        })) ?? session;
    }

    const nowIso = new Date().toISOString();
    const order = await createOrder({
      order_code: generateOrderCode(),
      session_id: session.id,
      product_id: targetProduct.id,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_city: customerCity,
      bank_name: bankName,
      case_description: caseDescription,
      payment_plan_file_name: paymentPlanFileName,
      payment_plan_file_data: paymentPlanFileData,
      amount_bs: authoritativeAmountBs,
      receipt_note: isFreeSpot
        ? receiptNote ?? 'Beca 1.º cupo gratis (beca_primer_cupo)'
        : receiptNote,
      validation_mode: isFreeSpot ? 'auto' : 'manual',
      status: isFreeSpot ? 'approved' : initialStatus,
      validated_by: isFreeSpot ? 'beca_primer_cupo' : undefined,
      validated_at: isFreeSpot ? nowIso : undefined,
      isTest: isTestFlag,
      dedupKey: buildDedupKey([
        customerPhone,
        bankName ?? '',
        authoritativeAmountBs,
        targetProduct.slug,
      ]),
    });

    if (requestedSessionId) {
      await linkRequestToConversation(requestedSessionId, {
        requestId: order.id,
        orderCode: order.order_code,
        serviceInterest: targetProduct.name,
        contactInfo: {
          name: customerName,
          phone: customerPhone,
          city: customerCity,
          bankName,
        },
        requiresAdvisor: true,
        qualificationReason: isFreeSpot
          ? `1.º cupo gratis confirmado (${order.order_code})`
          : `Orden QR generada (${order.order_code})`,
      });
    }

    await addMessage({
      session_id: session.id,
      role: 'assistant',
      content: isFreeSpot
        ? `¡Felicidades, ${customerName}! Ocupaste el 1.º cupo GRATIS (${order.order_code}) para el Curso en Vivo de 3 Horas (Viernes 18 de diciembre, 7:00 PM). Tu inscripción quedó confirmada al instante.`
        : `¡Listo, ${customerName}! Generé tu orden ${order.order_code} por ${order.amount_bs} Bs. Escanea el QR desde tu app bancaria y pulsa "Ya pagué" para validar en minutos.`,
      options_shown: isFreeSpot
        ? [
            { label: 'Prefiero ayuda por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
          ]
        : [
            { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
            { label: 'Prefiero ayuda por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
          ],
      node_at_time: effectiveNode,
      quick_reply_used: false,
      tokens_used: 0,
      latency_ms: 0,
    });

    const messages = await listMessagesBySession(session.id);
    await upsertInsight(analyzeSessionInsight(session, messages));

    return NextResponse.json(
      {
        ok: true,
        order: isFreeSpot ? { ...order, payment_method: 'beca_primer_cupo' } : order,
        session,
        isFreeSpot,
        appliedTier,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[api/orders POST] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudo crear la orden QR.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as UpdateOrderBody;
    const requestId = body.requestId ?? body.request_id;
    const requestCode = body.requestCode ?? body.request_code;

    if (requestId || requestCode) {
      const existingReq = requestId
        ? await getServiceRequestById(requestId)
        : await getServiceRequestByCode(requestCode!);

      if (!existingReq) {
        return NextResponse.json(
          { ok: false, error: 'Solicitud de servicio no encontrada.' },
          { status: 404 }
        );
      }

      const nextReqStatus =
        (body.status as ServiceRequestStatus | undefined) ?? existingReq.status;
      const advisorNotes =
        body.advisorNotes ?? body.advisor_notes ?? existingReq.advisor_notes ?? null;

      const updatedRequest =
        (await updateServiceRequest(existingReq.id, {
          status: nextReqStatus,
          advisor_notes: advisorNotes,
        })) ?? existingReq;

      return NextResponse.json({ ok: true, request: updatedRequest });
    }

    const orderId = body.orderId ?? body.order_id;
    const orderCode = body.orderCode ?? body.order_code;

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

    const nextStatus: OrderStatus = (body.status as OrderStatus) ?? 'awaiting_validation';
    const receiptNote = body.receiptNote ?? body.receipt_note ?? order.receipt_note ?? null;
    const receiptUrl = body.receiptUrl ?? body.receipt_url ?? order.receipt_url ?? null;

    const updatedOrder =
      (await updateOrder(order.id, {
        status: nextStatus,
        receipt_note: receiptNote,
        receipt_url: receiptUrl,
      })) ?? order;

    const updatedSession = await updateSession(order.session_id, {
      status: nextStatus === 'awaiting_validation' ? 'awaiting_validation' : undefined,
      current_node: 5,
      drop_off_node: 5,
    });

    if (updatedSession) {
      await addMessage({
        session_id: updatedSession.id,
        role: 'assistant',
        content: `¡Recibido! Tu orden ${updatedOrder.order_code} está en validación (toma unos minutos). Te avisaremos aquí mismo y a tu WhatsApp apenas se confirme el abono.`,
        options_shown: [
          { label: '¿Cuánto tarda la validación?', intent: 'resolve_doubt', next_node: 5 },
        ],
        node_at_time: 5,
        quick_reply_used: false,
        tokens_used: 0,
        latency_ms: 0,
      });

      const messages = await listMessagesBySession(updatedSession.id);
      await upsertInsight(analyzeSessionInsight(updatedSession, messages));
    }

    return NextResponse.json({
      ok: true,
      order: updatedOrder,
      session: updatedSession,
      confirmationMessage: `¡Recibido! Tu orden ${updatedOrder.order_code} está en validación. Te confirmaremos en minutos.`,
    });
  } catch (error) {
    console.error('[api/orders PATCH] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al actualizar el estado de la orden.' },
      { status: 500 }
    );
  }
}
