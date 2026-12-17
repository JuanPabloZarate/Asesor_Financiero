import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  addMessage,
  buildDedupKey,
  createOrder,
  createSession,
  generateOrderCode,
  generateSessionCode,
  getLatestSessionByAnonymousId,
  getOrderByCode,
  getOrderById,
  getOrderBySessionId,
  getSessionById,
  listMessagesBySession,
  updateOrder,
  updateSession,
  upsertInsight,
} from '@/lib/db';
import { analyzeSessionInsight } from '@/lib/chatEngine';
import { EXPRESS_PRODUCT, EXPRESS_PRODUCT_ID } from '@/data/knowledgeBase';
import type { ChatSession, OrderStatus } from '@/types';

interface CreateOrderBody {
  sessionId?: string;
  session_id?: string;
  anonymousId?: string;
  anonymous_id?: string;
  productSlug?: string;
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
  status?: OrderStatus;
  receiptNote?: string;
  receipt_note?: string;
  receiptUrl?: string;
  receipt_url?: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderCode = searchParams.get('orderCode') ?? searchParams.get('order_code');
    const orderId = searchParams.get('orderId') ?? searchParams.get('order_id');
    const sessionId = searchParams.get('sessionId') ?? searchParams.get('session_id');

    let order = null;
    if (orderId) {
      order = await getOrderById(orderId);
    } else if (orderCode) {
      order = await getOrderByCode(orderCode);
    } else if (sessionId) {
      order = await getOrderBySessionId(sessionId);
    } else {
      return NextResponse.json(
        { ok: false, error: 'Se requiere orderCode, orderId o sessionId.' },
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

    const requestedSessionId = body.sessionId ?? body.session_id;
    const anonymousId =
      body.anonymousId ?? body.anonymous_id ?? `anon_${crypto.randomUUID()}`;

    let session: ChatSession | null = null;
    if (requestedSessionId) {
      session = await getSessionById(requestedSessionId);
    }
    if (!session && anonymousId) {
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
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_city: customerCity,
        current_node: initialStatus === 'awaiting_validation' ? 5 : 4,
        status:
          initialStatus === 'awaiting_validation'
            ? 'awaiting_validation'
            : 'qr_sent',
        drop_off_node: initialStatus === 'awaiting_validation' ? 5 : 4,
        diagnostic_context: diagnosticContext,
        isTest: isTestFlag,
      });
    } else {
      session =
        (await updateSession(session.id, {
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_city: customerCity,
          current_node: initialStatus === 'awaiting_validation' ? 5 : 4,
          drop_off_node: initialStatus === 'awaiting_validation' ? 5 : 4,
          status:
            session.status === 'paid'
              ? 'paid'
              : initialStatus === 'awaiting_validation'
              ? 'awaiting_validation'
              : 'qr_sent',
          diagnostic_context: diagnosticContext ?? session.diagnostic_context,
        })) ?? session;
    }

    const order = await createOrder({
      order_code: generateOrderCode(),
      session_id: session.id,
      product_id: EXPRESS_PRODUCT.id,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_city: customerCity,
      bank_name: bankName,
      case_description: caseDescription,
      payment_plan_file_name: paymentPlanFileName,
      payment_plan_file_data: paymentPlanFileData,
      amount_bs: EXPRESS_PRODUCT.price_bs,
      receipt_note: receiptNote,
      validation_mode: 'manual',
      status: initialStatus,
      isTest: isTestFlag,
      dedupKey: buildDedupKey([
        customerPhone,
        bankName ?? '',
        EXPRESS_PRODUCT.price_bs,
      ]),
    });

    await addMessage({
      session_id: session.id,
      role: 'assistant',
      content: `¡Listo, ${customerName}! Generé tu orden ${order.order_code} por ${order.amount_bs} Bs. Escanea el QR desde tu app bancaria y pulsa "Ya pagué" para validar en minutos.`,
      options_shown: [
        { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
        { label: 'Prefiero ayuda por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
      ],
      node_at_time: 4,
      quick_reply_used: false,
      tokens_used: 0,
      latency_ms: 0,
    });

    const messages = await listMessagesBySession(session.id);
    await upsertInsight(analyzeSessionInsight(session, messages));

    return NextResponse.json({ ok: true, order, session }, { status: 201 });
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

    const nextStatus: OrderStatus = body.status ?? 'awaiting_validation';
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
