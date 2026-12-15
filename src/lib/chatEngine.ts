import { GoogleGenAI } from '@google/genai';
import type {
  ChatEngineResponse,
  ChatInsight,
  ChatMessage,
  ChatNode,
  ChatOption,
  ChatSession,
  Product,
} from '@/types';
import {
  CACHED_QUICK_REPLIES,
  EXPRESS_PRODUCT,
  PLAYBOOK_NODES,
} from '@/data/knowledgeBase';

export interface ChatTurnInput {
  session: ChatSession;
  userMessage: string;
  quickReplyUsed?: boolean;
  optionClicked?: string | null;
  history?: ChatMessage[];
  product?: Product;
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function hasLeadInfo(session: ChatSession): boolean {
  return Boolean(session.customer_name?.trim() && session.customer_phone?.trim());
}

function isFastTrackIntent(normalized: string, optionClicked?: string | null): boolean {
  if (optionClicked) {
    const normOpt = normalizeText(optionClicked);
    if (
      normOpt.includes('qr') ||
      normOpt.includes('diagnostico express') ||
      normOpt.includes('pedir') ||
      normOpt.includes('empezar') ||
      normOpt.includes('lo quiero') ||
      normOpt.includes('pagar')
    ) {
      return true;
    }
  }

  return (
    normalized.includes('pasame el qr') ||
    normalized.includes('quiero el qr') ||
    normalized.includes('generar qr') ||
    normalized.includes('generar mi qr') ||
    normalized.includes('quiero comprar') ||
    normalized.includes('quiero el diagnostico') ||
    normalized.includes('quiero mi diagnostico') ||
    normalized.includes('pedir diagnostico') ||
    normalized.includes('lo quiero') ||
    normalized.includes('como pago') ||
    normalized.includes('quiero pagar') ||
    normalized.includes('reservar') ||
    normalized === 'si'
  );
}

function isWhatsAppRescueIntent(normalized: string): boolean {
  return (
    normalized.includes('prefiero whatsapp') ||
    normalized.includes('hablar por whatsapp') ||
    normalized.includes('contacto por whatsapp') ||
    normalized.includes('solo estaba mirando')
  );
}

function matchCachedReply(normalized: string) {
  for (const entry of Object.values(CACHED_QUICK_REPLIES)) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry;
    }
  }
  return null;
}

function enforceWordLimit(message: string, maxWords = 45): string {
  const words = message.trim().split(/\s+/);
  if (words.length <= maxWords) return message.trim();
  return `${words.slice(0, maxWords).join(' ').replace(/[.,;:!?]+$/, '')}.`;
}

function buildDiagnosticHookPrefix(session: ChatSession): string {
  const ctx = session.diagnostic_context;
  if (!ctx || !ctx.estimatedMonthlySavingsMaxBs) return '';
  return `Con tu estimación de ahorro (hasta Bs. ${ctx.estimatedMonthlySavingsMaxBs}/mes), `;
}

function buildFastTrackResponse(session: ChatSession, product: Product): ChatEngineResponse {
  const readyForQr = hasLeadInfo(session);
  if (readyForQr) {
    return {
      message: enforceWordLimit(
        `¡Perfecto, ${session.customer_name}! Ya tenemos tus datos para el ${product.name} (Bs. ${product.price_bs}). Te contactaremos por WhatsApp con el enlace de pago automatizado y tu análisis en menos de 15 minutos.`
      ),
      options: [
        { label: '¿Qué documento envío luego?', intent: 'resolve_doubt', next_node: 5 },
        { label: 'Ver Asesoría Completa (215 Bs. neto)', intent: 'upsell_inquiry', next_node: 5 },
      ],
      next_node: 5,
      tokens_used: 0,
      cached: true,
      should_request_lead_capture: false,
      should_show_qr: false,
    };
  }

  return {
    message: enforceWordLimit(
      `¡Listo! Para activar tu ${product.name} (Bs. ${product.price_bs}, escaneo de plan de pagos + verificación de seguro), completa tus datos, banco y sube tu plan de pagos si lo tienes.`
    ),
    options: [
      { label: '¿Qué incluye por Bs. 49?', intent: 'resolve_doubt', next_node: 3 },
      { label: '¿Cuánto demora la respuesta?', intent: 'resolve_doubt', next_node: 3 },
      { label: 'Prefiero hablar por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
    ],
    next_node: 4,
    tokens_used: 0,
    cached: true,
    should_request_lead_capture: true,
    should_show_qr: false,
  };
}

function buildDeterministicResponse(
  session: ChatSession,
  userMessage: string,
  product: Product
): ChatEngineResponse {
  const normalized = normalizeText(userMessage);
  const currentNode = session.current_node || 1;
  const diagPrefix = buildDiagnosticHookPrefix(session);

  // 1. WhatsApp / Rescate
  if (isWhatsAppRescueIntent(normalized)) {
    const node6 = PLAYBOOK_NODES[6];
    return {
      message: enforceWordLimit(
        'Sin problema. Déjanos tu número de WhatsApp o dime qué duda te frena sobre tu cuota y te orientamos sin compromiso.'
      ),
      options: node6.defaultOptions,
      next_node: 6,
      tokens_used: 0,
      cached: true,
    };
  }

  // 2. Coincidencia con respuestas cacheadas ($0 tokens)
  const cached = matchCachedReply(normalized);
  if (cached) {
    return {
      message: enforceWordLimit(cached.message),
      options: cached.options,
      next_node: cached.next_node,
      tokens_used: 0,
      cached: true,
    };
  }

  // 3. Detección por palabras clave de créditos en Bolivia
  if (
    normalized.includes('tre') ||
    normalized.includes('tasa') ||
    normalized.includes('seguro') ||
    normalized.includes('desgravamen') ||
    normalized.includes('reprogram') ||
    normalized.includes('bajar cuota') ||
    normalized.includes('cuota') ||
    normalized.includes('plan de pagos')
  ) {
    return {
      message: enforceWordLimit(
        `${diagPrefix}un experto escanea tu plan de pagos y pagos iniciales para bajar tu cuota (reprogramación o reclamo ASFI) y verificar cómo te cubre tu seguro. Cuesta Bs. 49. ¿Lo activamos?`
      ),
      options: [
        { label: 'Sí, quiero mi Diagnóstico (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
        { label: '¿Cuánto puedo bajar mi cuota?', intent: 'resolve_doubt', next_node: 3 },
        { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
      ],
      next_node: 3,
      tokens_used: 0,
      cached: true,
    };
  }

  // 4. Saludo / Inicio o mensaje general según nodo
  if (currentNode === 1) {
    const node1 = PLAYBOOK_NODES[1];
    const msg = session.diagnostic_context?.estimatedMonthlySavingsMaxBs
      ? `${diagPrefix}por Bs. 49 escaneamos tu plan de pagos y pagos iniciales para bajar tu cuota (reprogramación o reclamo ASFI) y verificar tu seguro. ¿Lo activamos?`
      : node1.defaultMessage;
    return {
      message: enforceWordLimit(msg),
      options: node1.defaultOptions,
      next_node: 2,
      tokens_used: 0,
      cached: true,
    };
  }

  // 5. Fallback consultivo Regla A-R-P
  return {
    message: enforceWordLimit(
      `${diagPrefix}con el ${product.name} (Bs. ${product.price_bs}, garantía 100%) escaneamos tu plan de pagos y pagos iniciales para bajar tu cuota (reprogramación o reclamo ASFI) y verificar tu seguro. ¿Empezamos?`
    ),
    options: [
      { label: 'Sí, solicitar Diagnóstico (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cuánto puedo bajar mi cuota?', intent: 'resolve_doubt', next_node: 3 },
      { label: '¿Y si el banco no me hace caso?', intent: 'objection', next_node: 3 },
    ],
    next_node: 3,
    tokens_used: 0,
    cached: true,
  };
}

interface GeminiStructuredOutput {
  message: string;
  options: Array<{
    label: string;
    intent: string;
    next_node?: number;
  }>;
  next_node: number;
}

async function callGeminiRouter(
  apiKey: string,
  session: ChatSession,
  userMessage: string,
  history: ChatMessage[],
  product: Product
): Promise<ChatEngineResponse | null> {
  try {
    const ai = new GoogleGenAI({ apiKey });

    const recentHistory = history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Cliente' : 'Asesor'}: ${m.content}`)
      .join('\n');

    const diagnosticSummary = session.diagnostic_context
      ? JSON.stringify(session.diagnostic_context)
      : 'No provisto aún';

    const systemPrompt = `Eres un asesor financiero experto en créditos en Bolivia (ASFI, PRM, TRE, seguros de desgravamen/cesantía, reprogramaciones) y closer consultivo para el producto "${product.name}" (Bs. ${product.price_bs}, pago único, entrega ${product.delivery_time}).

REGLAS ESTRICTAS:
1. Regla A-R-P (Acepta -> Resuelve -> Propón): valida brevemente al cliente, responde con dato real de la base de conocimiento y cierra con 1 pregunta clara.
2. MÁXIMO 45 palabras en "message". Tono cercano, profesional, español de Bolivia.
3. CERO alucinaciones: solo afirma precios (Bs. ${product.price_bs}, upsell Bs. ${product.knowledge_base.upsell?.price_bs ?? 250}), tiempos y garantías que están en el contexto.
4. Siempre devuelve 2 o 3 "options" persuasivas. La opción #1 SIEMPRE debe orientarse al cierre QR ("fast_track_buy", next_node: 4).
5. Nodos: 1=Gancho, 2=Calificación, 3=Propuesta/Objeciones, 4=Cierre QR, 5=Validación, 6=Rescate.

BASE DE CONOCIMIENTO:
- Resumen: ${product.knowledge_base.summary}
- Garantía: ${product.knowledge_base.guarantee}
- Contexto ASFI: ${product.knowledge_base.asfiContext.join(' | ')}
- Objeciones frecuentes: ${JSON.stringify(product.knowledge_base.commonObjections)}
- Diagnóstico gratuito del usuario: ${diagnosticSummary}
- Nodo actual: ${session.current_node}

Devuelve ÚNICAMENTE JSON válido con esta forma exacta:
{
  "message": "texto <= 45 palabras",
  "options": [
    { "label": "texto corto botón", "intent": "fast_track_buy", "next_node": 4 },
    { "label": "texto corto botón 2", "intent": "resolve_doubt", "next_node": 3 }
  ],
  "next_node": 3
}`;

    const userPrompt = recentHistory
      ? `Historial reciente:\n${recentHistory}\n\nMensaje actual del cliente: "${userMessage}"`
      : `Mensaje actual del cliente: "${userMessage}"`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `${systemPrompt}\n\n${userPrompt}`,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) return null;

    const parsed = JSON.parse(rawText) as GeminiStructuredOutput;
    if (!parsed.message || !Array.isArray(parsed.options) || parsed.options.length === 0) {
      return null;
    }

    const safeNode = ([1, 2, 3, 4, 5, 6].includes(parsed.next_node)
      ? parsed.next_node
      : 3) as ChatNode;

    const sanitizedOptions: ChatOption[] = parsed.options.slice(0, 3).map((opt) => ({
      label: String(opt.label).slice(0, 50),
      intent: opt.intent || 'resolve_doubt',
      next_node: ([1, 2, 3, 4, 5, 6].includes(Number(opt.next_node))
        ? Number(opt.next_node)
        : 3) as ChatNode,
    }));

    const tokensUsed = response.usageMetadata?.totalTokenCount ?? 150;

    return {
      message: enforceWordLimit(parsed.message, 45),
      options: sanitizedOptions,
      next_node: safeNode,
      tokens_used: tokensUsed,
      cached: false,
      should_request_lead_capture: safeNode === 4 && !hasLeadInfo(session),
      should_show_qr: safeNode === 4 && hasLeadInfo(session),
    };
  } catch {
    return null;
  }
}

/**
 * Orquestador Híbrido Nodos + IA (Regla A-R-P, <=45 palabras, 2-3 opciones persuasivas).
 * Usa caché ($0 tokens) para chips rápidos / objeciones conocidas, Gemini si GEMINI_API_KEY está presente,
 * y fallback determinístico 100% funcional offline.
 */
export async function runChatTurn(input: ChatTurnInput): Promise<ChatEngineResponse> {
  const product = input.product ?? EXPRESS_PRODUCT;
  const userMessage = input.userMessage.trim();
  const normalized = normalizeText(userMessage);

  // 1. Fast-Track directo al Nodo 4 (Cobro QR)
  if (isFastTrackIntent(normalized, input.optionClicked)) {
    return buildFastTrackResponse(input.session, product);
  }

  // 2. Si usó chip rápido o coincide exactamente con caché -> $0 tokens
  if (input.quickReplyUsed || matchCachedReply(normalized) || isWhatsAppRescueIntent(normalized)) {
    return buildDeterministicResponse(input.session, userMessage, product);
  }

  // 3. Texto libre: intentar Gemini si GEMINI_API_KEY está configurada
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const aiResponse = await callGeminiRouter(
      apiKey,
      input.session,
      userMessage,
      input.history ?? [],
      product
    );
    if (aiResponse) {
      return aiResponse;
    }
  }

  // 4. Fallback determinístico offline
  return buildDeterministicResponse(input.session, userMessage, product);
}

/**
 * Etiquetado ligero de insights de conversación (para Data Flywheel / Admin Panel).
 */
export function analyzeSessionInsight(
  session: ChatSession,
  messages: ChatMessage[]
): Omit<ChatInsight, 'id' | 'analyzed_at'> {
  const userMessages = messages.filter((m) => m.role === 'user');
  const combined = normalizeText(userMessages.map((m) => m.content).join(' '));

  let intent_detected: ChatInsight['intent_detected'] = 'duda_uso';
  if (session.status === 'paid' || session.status === 'qr_sent' || session.status === 'awaiting_validation') {
    intent_detected = 'compra_directa';
  } else if (combined.includes('cuanto') || combined.includes('compar') || combined.includes('banco')) {
    intent_detected = 'comparacion';
  } else if (userMessages.length <= 1) {
    intent_detected = 'curioso';
  }

  let main_objection: ChatInsight['main_objection'] = 'ninguna';
  if (combined.includes('seguro pagar') || combined.includes('qr') || combined.includes('estafa')) {
    main_objection = 'desconfianza_qr';
  } else if (combined.includes('caro') || combined.includes('precio') || combined.includes('45')) {
    main_objection = 'precio';
  } else if (combined.includes('garantia') || combined.includes('no me hace caso') || combined.includes('devolv')) {
    main_objection = 'garantia';
  } else if (combined.includes('tarda') || combined.includes('demora') || combined.includes('tiempo')) {
    main_objection = 'envio';
  }

  const firstMeaningfulQuote =
    userMessages.find((m) => m.content.trim().length > 10)?.content ??
    userMessages[0]?.content ??
    'Consulta sobre aumento de cuota de crédito';

  const sentiment: ChatInsight['sentiment'] =
    session.status === 'paid' || combined.includes('gracias') || combined.includes('excelente')
      ? 'positivo'
      : combined.includes('caro') || combined.includes('estafa') || combined.includes('no sirve')
      ? 'frustrado'
      : 'neutral';

  const requested_new_product = combined.includes('asesoria completa')
    ? 'Asesoría Completa PRM/ASFI'
    : null;

  return {
    session_id: session.id,
    intent_detected,
    main_objection,
    pain_point_quote: firstMeaningfulQuote.slice(0, 180),
    requested_new_product,
    sentiment,
  };
}
