import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit as firestoreLimit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirestoreClient, isFirebaseConfigured } from '@/lib/firebase';
import type {
  ChatInsight,
  ChatMessage,
  ChatSession,
  KnowledgeBaseItem,
  ProcessRequest,
  QROrder,
  VocEntry,
} from '@/types';
import {
  BOLIVIA_BANKS,
  CACHED_QUICK_REPLIES,
  EXPRESS_PRODUCT,
  FAQ_ITEMS,
  FINANCIAL_NEWS_BOLIVIA,
  PLAYBOOK_NODES,
} from '@/data/knowledgeBase';

interface LocalStoreData {
  sessions: Record<string, ChatSession>;
  messages: Record<string, ChatMessage>;
  orders: Record<string, QROrder>;
  insights: Record<string, ChatInsight>;
  processRequests: Record<string, ProcessRequest>;
  knowledgeBase: Record<string, KnowledgeBaseItem>;
  vocEntries: Record<string, VocEntry>;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'mvp-store.json');

const globalForStore = globalThis as typeof globalThis & {
  __mvpLocalStore?: LocalStoreData;
};

function createEmptyStore(): LocalStoreData {
  return {
    sessions: {},
    messages: {},
    orders: {},
    insights: {},
    processRequests: {},
    knowledgeBase: {},
    vocEntries: {},
  };
}

function readLocalStore(): LocalStoreData {
  if (globalForStore.__mvpLocalStore) {
    return globalForStore.__mvpLocalStore;
  }

  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      const store: LocalStoreData = {
        sessions: parsed.sessions ?? {},
        messages: parsed.messages ?? {},
        orders: parsed.orders ?? {},
        insights: parsed.insights ?? {},
        processRequests: parsed.processRequests ?? {},
        knowledgeBase: parsed.knowledgeBase ?? {},
        vocEntries: parsed.vocEntries ?? {},
      };
      globalForStore.__mvpLocalStore = store;
      return store;
    }
  } catch (error) {
    console.warn('[db] Could not read .data/mvp-store.json; using memory store.', error);
  }

  const empty = createEmptyStore();
  globalForStore.__mvpLocalStore = empty;
  return empty;
}

function writeLocalStore(store: LocalStoreData): void {
  globalForStore.__mvpLocalStore = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (error) {
    // Read-only filesystem (e.g., serverless without external DB): keep in-memory store.
    console.warn('[db] Could not persist .data/mvp-store.json; kept in memory.', error);
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function generateSessionCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `CH-${y}${m}${d}-${suffix}`;
}

export function generateOrderCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${num}`;
}

export function getStorageBackend(): 'firestore' | 'local' {
  return isFirebaseConfigured && getFirestoreClient() ? 'firestore' : 'local';
}

// ============================================================================
// Sessions (chat_sessions)
// ============================================================================

export async function createSession(
  input: Omit<ChatSession, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<ChatSession> {
  const now = new Date().toISOString();
  const session: ChatSession = {
    ...input,
    id: input.id ?? generateId(),
    created_at: now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(doc(firestore, 'chat_sessions', session.id), stripUndefined(session as unknown as Record<string, unknown>));
    return session;
  }

  const store = readLocalStore();
  store.sessions[session.id] = session;
  writeLocalStore(store);
  return session;
}

export async function getSessionById(id: string): Promise<ChatSession | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'chat_sessions', id));
    return snap.exists() ? (snap.data() as ChatSession) : null;
  }

  const store = readLocalStore();
  return store.sessions[id] ?? null;
}

export async function getSessionByCode(sessionCode: string): Promise<ChatSession | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_sessions'),
      where('session_code', '==', sessionCode),
      firestoreLimit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as ChatSession);
  }

  const store = readLocalStore();
  return (
    Object.values(store.sessions).find((s) => s.session_code === sessionCode) ??
    null
  );
}

export async function getLatestSessionByAnonymousId(
  anonymousId: string,
  productId?: string
): Promise<ChatSession | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_sessions'),
      where('anonymous_id', '==', anonymousId),
      orderBy('updated_at', 'desc'),
      firestoreLimit(10)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as ChatSession);
    if (productId) {
      return items.find((s) => s.product_id === productId) ?? null;
    }
    return items[0] ?? null;
  }

  const store = readLocalStore();
  const matching = Object.values(store.sessions)
    .filter(
      (s) =>
        s.anonymous_id === anonymousId &&
        (!productId || s.product_id === productId)
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return matching[0] ?? null;
}

export async function updateSession(
  id: string,
  patch: Partial<ChatSession>
): Promise<ChatSession | null> {
  const updatedAt = new Date().toISOString();
  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'chat_sessions', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({ ...patch, updated_at: updatedAt } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return { ...(existing.data() as ChatSession), ...payload } as ChatSession;
  }

  const store = readLocalStore();
  const existing = store.sessions[id];
  if (!existing) return null;
  const updated: ChatSession = {
    ...existing,
    ...patch,
    updated_at: updatedAt,
  };
  store.sessions[id] = updated;
  writeLocalStore(store);
  return updated;
}

export async function listSessions(maxItems = 100): Promise<ChatSession[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_sessions'),
      orderBy('updated_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatSession);
  }

  const store = readLocalStore();
  return Object.values(store.sessions)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, maxItems);
}

// ============================================================================
// Messages (chat_messages)
// ============================================================================

export async function addMessage(
  input: Omit<ChatMessage, 'id' | 'created_at'> & { id?: string }
): Promise<ChatMessage> {
  const message: ChatMessage = {
    ...input,
    id: input.id ?? generateId(),
    created_at: new Date().toISOString(),
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'chat_messages', message.id),
      stripUndefined(message as unknown as Record<string, unknown>)
    );
    return message;
  }

  const store = readLocalStore();
  store.messages[message.id] = message;
  writeLocalStore(store);
  return message;
}

export async function listMessagesBySession(
  sessionId: string
): Promise<ChatMessage[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_messages'),
      where('session_id', '==', sessionId),
      orderBy('created_at', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatMessage);
  }

  const store = readLocalStore();
  return Object.values(store.messages)
    .filter((m) => m.session_id === sessionId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

// ============================================================================
// QR Orders (qr_orders)
// ============================================================================

export async function createOrder(
  input: Omit<QROrder, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<QROrder> {
  const now = new Date().toISOString();
  const order: QROrder = {
    ...input,
    id: input.id ?? generateId(),
    created_at: now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'qr_orders', order.id),
      stripUndefined(order as unknown as Record<string, unknown>)
    );
    return order;
  }

  const store = readLocalStore();
  store.orders[order.id] = order;
  writeLocalStore(store);
  return order;
}

export async function getOrderById(id: string): Promise<QROrder | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'qr_orders', id));
    return snap.exists() ? (snap.data() as QROrder) : null;
  }

  const store = readLocalStore();
  return store.orders[id] ?? null;
}

export async function getOrderByCode(orderCode: string): Promise<QROrder | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'qr_orders'),
      where('order_code', '==', orderCode),
      firestoreLimit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as QROrder);
  }

  const store = readLocalStore();
  return (
    Object.values(store.orders).find((o) => o.order_code === orderCode) ?? null
  );
}

export async function getOrderBySessionId(
  sessionId: string
): Promise<QROrder | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'qr_orders'),
      where('session_id', '==', sessionId),
      orderBy('created_at', 'desc'),
      firestoreLimit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as QROrder);
  }

  const store = readLocalStore();
  const matching = Object.values(store.orders)
    .filter((o) => o.session_id === sessionId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return matching[0] ?? null;
}

export async function updateOrder(
  id: string,
  patch: Partial<QROrder>
): Promise<QROrder | null> {
  const updatedAt = new Date().toISOString();
  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'qr_orders', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({ ...patch, updated_at: updatedAt } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return { ...(existing.data() as QROrder), ...payload } as QROrder;
  }

  const store = readLocalStore();
  const existing = store.orders[id];
  if (!existing) return null;
  const updated: QROrder = {
    ...existing,
    ...patch,
    updated_at: updatedAt,
  };
  store.orders[id] = updated;
  writeLocalStore(store);
  return updated;
}

export async function listOrders(maxItems = 100): Promise<QROrder[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'qr_orders'),
      orderBy('created_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as QROrder);
  }

  const store = readLocalStore();
  return Object.values(store.orders)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, maxItems);
}

// ============================================================================
// Insights (chat_insights)
// ============================================================================

export async function upsertInsight(
  input: Omit<ChatInsight, 'id' | 'analyzed_at'> & { id?: string }
): Promise<ChatInsight> {
  const analyzedAt = new Date().toISOString();
  const existing = await getInsightBySessionId(input.session_id);
  const insight: ChatInsight = {
    ...input,
    id: existing?.id ?? input.id ?? generateId(),
    analyzed_at: analyzedAt,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'chat_insights', insight.id),
      stripUndefined(insight as unknown as Record<string, unknown>)
    );
    return insight;
  }

  const store = readLocalStore();
  store.insights[insight.id] = insight;
  writeLocalStore(store);
  return insight;
}

export async function getInsightBySessionId(
  sessionId: string
): Promise<ChatInsight | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_insights'),
      where('session_id', '==', sessionId),
      firestoreLimit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as ChatInsight);
  }

  const store = readLocalStore();
  return (
    Object.values(store.insights).find((i) => i.session_id === sessionId) ??
    null
  );
}

export async function listInsights(maxItems = 100): Promise<ChatInsight[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_insights'),
      orderBy('analyzed_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatInsight);
  }

  const store = readLocalStore();
  return Object.values(store.insights)
    .sort((a, b) => b.analyzed_at.localeCompare(a.analyzed_at))
    .slice(0, maxItems);
}

export async function listRecentMessages(maxItems = 200): Promise<ChatMessage[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'chat_messages'),
      orderBy('created_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatMessage);
  }

  const store = readLocalStore();
  return Object.values(store.messages)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, maxItems);
}

// ============================================================================
// Process Requests (process_requests)
// ============================================================================

export async function createProcessRequest(
  input: Omit<ProcessRequest, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<ProcessRequest> {
  const now = new Date().toISOString();
  const item: ProcessRequest = {
    ...input,
    id: input.id ?? generateId(),
    created_at: now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'process_requests', item.id),
      stripUndefined(item as unknown as Record<string, unknown>)
    );
    return item;
  }

  const store = readLocalStore();
  store.processRequests[item.id] = item;
  writeLocalStore(store);
  return item;
}

export async function getProcessRequestById(id: string): Promise<ProcessRequest | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'process_requests', id));
    return snap.exists() ? (snap.data() as ProcessRequest) : null;
  }

  const store = readLocalStore();
  return store.processRequests[id] ?? null;
}

export async function upsertProcessRequest(
  input: Omit<ProcessRequest, 'created_at' | 'updated_at'> & {
    created_at?: string;
  }
): Promise<ProcessRequest> {
  const now = new Date().toISOString();
  const existing = await getProcessRequestById(input.id);
  const item: ProcessRequest = {
    ...(existing ?? {}),
    ...input,
    created_at: existing?.created_at ?? input.created_at ?? now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'process_requests', item.id),
      stripUndefined(item as unknown as Record<string, unknown>)
    );
    return item;
  }

  const store = readLocalStore();
  store.processRequests[item.id] = item;
  writeLocalStore(store);
  return item;
}

export async function updateProcessRequest(
  id: string,
  patch: Partial<ProcessRequest>
): Promise<ProcessRequest | null> {
  const updatedAt = new Date().toISOString();
  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'process_requests', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({
      ...patch,
      updated_at: updatedAt,
    } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return { ...(existing.data() as ProcessRequest), ...payload } as ProcessRequest;
  }

  const store = readLocalStore();
  const existing = store.processRequests[id];
  if (!existing) return null;
  const updated: ProcessRequest = {
    ...existing,
    ...patch,
    updated_at: updatedAt,
  };
  store.processRequests[id] = updated;
  writeLocalStore(store);
  return updated;
}

export async function listProcessRequests(maxItems = 200): Promise<ProcessRequest[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'process_requests'),
      orderBy('updated_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProcessRequest);
  }

  const store = readLocalStore();
  return Object.values(store.processRequests)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, maxItems);
}

// ============================================================================
// Knowledge Base Items (knowledge_base_items)
// ============================================================================

function buildSeedKnowledgeBaseItems(): KnowledgeBaseItem[] {
  const now = new Date().toISOString();
  const items: KnowledgeBaseItem[] = [];

  items.push({
    id: 'kb_product_express',
    slug: EXPRESS_PRODUCT.slug,
    title: `${EXPRESS_PRODUCT.name} (Bs. ${EXPRESS_PRODUCT.price_bs})`,
    category: 'producto',
    summary: EXPRESS_PRODUCT.subtitle ?? EXPRESS_PRODUCT.knowledge_base.summary,
    content: [
      EXPRESS_PRODUCT.knowledge_base.summary,
      '',
      'Beneficios:',
      ...EXPRESS_PRODUCT.knowledge_base.benefits.map((b) => `- ${b}`),
      '',
      'Incluye:',
      ...EXPRESS_PRODUCT.knowledge_base.includes.map((i) => `- ${i}`),
      '',
      `Entrega: ${EXPRESS_PRODUCT.knowledge_base.deliveryTime}`,
      `Garantía: ${EXPRESS_PRODUCT.knowledge_base.guarantee}`,
    ].join('\n'),
    status: 'activo',
    tags: ['producto', 'diagnostico-express', 'bs-49'],
    notes: 'Oferta principal activa en landing y chat.',
    source: 'src/data/knowledgeBase.ts#EXPRESS_PRODUCT',
    updated_by: 'sistema',
    created_at: now,
    updated_at: now,
  });

  if (EXPRESS_PRODUCT.knowledge_base.upsell) {
    const upsell = EXPRESS_PRODUCT.knowledge_base.upsell;
    items.push({
      id: 'kb_product_upsell',
      slug: 'asesoria-completa-prm-asfi',
      title: `${upsell.name} (Bs. ${upsell.price_bs})`,
      category: 'producto',
      summary: upsell.description,
      content: [
        upsell.description,
        '',
        'Incluye:',
        ...upsell.benefits.map((b) => `- ${b}`),
      ].join('\n'),
      status: 'activo',
      tags: ['upsell', 'asesoria-completa', 'bs-250'],
      notes: 'Upsell post-diagnóstico.',
      source: 'src/data/knowledgeBase.ts#EXPRESS_PRODUCT.upsell',
      updated_by: 'sistema',
      created_at: now,
      updated_at: now,
    });
  }

  FINANCIAL_NEWS_BOLIVIA.forEach((news, idx) => {
    items.push({
      id: `kb_news_${idx + 1}`,
      slug: `normativa-asfi-${idx + 1}`,
      title: news.title,
      category: 'normativa_asfi',
      summary: news.summary,
      content: `${news.summary}\n\nImpacto para el prestatario:\n${news.impact}\n\nReferencia: ${news.dateLabel}`,
      status: 'activo',
      tags: ['asfi', 'normativa', 'bolivia'],
      notes: news.dateLabel,
      source: 'src/data/knowledgeBase.ts#FINANCIAL_NEWS_BOLIVIA',
      updated_by: 'sistema',
      created_at: now,
      updated_at: now,
    });
  });

  EXPRESS_PRODUCT.knowledge_base.asfiContext.forEach((ctx, idx) => {
    items.push({
      id: `kb_asfi_ctx_${idx + 1}`,
      slug: `contexto-asfi-${idx + 1}`,
      title: `Criterio Regulatorio ASFI #${idx + 1}`,
      category: 'normativa_asfi',
      summary: ctx.slice(0, 120) + (ctx.length > 120 ? '...' : ''),
      content: ctx,
      status: 'activo',
      tags: ['asfi', 'rnsf', 'consumidor-financiero'],
      notes: null,
      source: 'src/data/knowledgeBase.ts#asfiContext',
      updated_by: 'sistema',
      created_at: now,
      updated_at: now,
    });
  });

  Object.entries(EXPRESS_PRODUCT.knowledge_base.commonObjections).forEach(
    ([key, response]) => {
      items.push({
        id: `kb_obj_${key}`,
        slug: `objecion-${key}`,
        title: `Objeción: ${key.replace(/_/g, ' ')}`,
        category: 'objeciones',
        summary: response.slice(0, 120) + (response.length > 120 ? '...' : ''),
        content: response,
        status: 'activo',
        tags: ['objecion', key],
        notes: null,
        source: `src/data/knowledgeBase.ts#commonObjections.${key}`,
        updated_by: 'sistema',
        created_at: now,
        updated_at: now,
      });
    }
  );

  Object.values(PLAYBOOK_NODES).forEach((node) => {
    items.push({
      id: `kb_node_${node.node}`,
      slug: `playbook-nodo-${node.node}`,
      title: `Nodo ${node.node}: ${node.name}`,
      category: 'playbook',
      summary: node.goal,
      content: `Objetivo: ${node.goal}\n\nMensaje base:\n${node.defaultMessage}\n\nOpciones:\n${node.defaultOptions
        .map((o) => `- ${o.label} (${o.intent})`)
        .join('\n')}`,
      status: 'activo',
      tags: ['playbook', `nodo-${node.node}`],
      notes: null,
      source: `src/data/knowledgeBase.ts#PLAYBOOK_NODES.${node.node}`,
      updated_by: 'sistema',
      created_at: now,
      updated_at: now,
    });
  });

  Object.entries(CACHED_QUICK_REPLIES).forEach(([key, qr]) => {
    items.push({
      id: `kb_qr_${key}`,
      slug: `quick-reply-${key}`,
      title: `Respuesta Rápida: ${key.replace(/_/g, ' ')}`,
      category: 'respuestas_rapidas',
      summary: qr.message.slice(0, 120) + (qr.message.length > 120 ? '...' : ''),
      content: `${qr.message}\n\nKeywords: ${qr.keywords.join(', ')}`,
      status: 'activo',
      tags: ['quick-reply', '$0-tokens', ...qr.keywords.slice(0, 3)],
      notes: `Dirige al nodo ${qr.next_node}`,
      source: `src/data/knowledgeBase.ts#CACHED_QUICK_REPLIES.${key}`,
      updated_by: 'sistema',
      created_at: now,
      updated_at: now,
    });
  });

  FAQ_ITEMS.forEach((faq, idx) => {
    items.push({
      id: `kb_faq_${idx + 1}`,
      slug: `faq-${idx + 1}`,
      title: faq.question,
      category: 'faq',
      summary: faq.answer.slice(0, 120) + (faq.answer.length > 120 ? '...' : ''),
      content: faq.answer,
      status: 'activo',
      tags: ['faq', 'landing'],
      notes: null,
      source: `src/data/knowledgeBase.ts#FAQ_ITEMS[${idx}]`,
      updated_by: 'sistema',
      created_at: now,
      updated_at: now,
    });
  });

  items.push({
    id: 'kb_banks_bolivia',
    slug: 'entidades-financieras-bolivia',
    title: `Catálogo de Bancos en Bolivia (${BOLIVIA_BANKS.length})`,
    category: 'bancos',
    summary: BOLIVIA_BANKS.join(', '),
    content: BOLIVIA_BANKS.map((b, i) => `${i + 1}. ${b}`).join('\n'),
    status: 'activo',
    tags: ['bancos', 'bolivia'],
    notes: 'Lista usada en formulario de diagnóstico y órdenes QR.',
    source: 'src/data/knowledgeBase.ts#BOLIVIA_BANKS',
    updated_by: 'sistema',
    created_at: now,
    updated_at: now,
  });

  return items;
}

export async function listKnowledgeBaseItems(): Promise<KnowledgeBaseItem[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'knowledge_base_items'),
      orderBy('updated_at', 'desc'),
      firestoreLimit(200)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => d.data() as KnowledgeBaseItem);
    }

    const seeded = buildSeedKnowledgeBaseItems();
    await Promise.all(
      seeded.map((item) =>
        setDoc(
          doc(firestore, 'knowledge_base_items', item.id),
          stripUndefined(item as unknown as Record<string, unknown>)
        )
      )
    );
    return seeded;
  }

  const store = readLocalStore();
  const existing = Object.values(store.knowledgeBase);
  if (existing.length === 0) {
    const seeded = buildSeedKnowledgeBaseItems();
    for (const item of seeded) {
      store.knowledgeBase[item.id] = item;
    }
    writeLocalStore(store);
    return seeded;
  }

  return existing.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function getKnowledgeBaseItemById(
  id: string
): Promise<KnowledgeBaseItem | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'knowledge_base_items', id));
    return snap.exists() ? (snap.data() as KnowledgeBaseItem) : null;
  }

  const store = readLocalStore();
  return store.knowledgeBase[id] ?? null;
}

export async function createKnowledgeBaseItem(
  input: Omit<KnowledgeBaseItem, 'id' | 'created_at' | 'updated_at'> & {
    id?: string;
  }
): Promise<KnowledgeBaseItem> {
  const now = new Date().toISOString();
  const item: KnowledgeBaseItem = {
    ...input,
    id: input.id ?? `kb_${generateId()}`,
    created_at: now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'knowledge_base_items', item.id),
      stripUndefined(item as unknown as Record<string, unknown>)
    );
    return item;
  }

  const store = readLocalStore();
  store.knowledgeBase[item.id] = item;
  writeLocalStore(store);
  return item;
}

export async function updateKnowledgeBaseItem(
  id: string,
  patch: Partial<KnowledgeBaseItem>
): Promise<KnowledgeBaseItem | null> {
  const updatedAt = new Date().toISOString();
  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'knowledge_base_items', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({
      ...patch,
      updated_at: updatedAt,
    } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return {
      ...(existing.data() as KnowledgeBaseItem),
      ...payload,
    } as KnowledgeBaseItem;
  }

  const store = readLocalStore();
  if (Object.keys(store.knowledgeBase).length === 0) {
    await listKnowledgeBaseItems();
  }
  const existing = store.knowledgeBase[id];
  if (!existing) return null;
  const updated: KnowledgeBaseItem = {
    ...existing,
    ...patch,
    updated_at: updatedAt,
  };
  store.knowledgeBase[id] = updated;
  writeLocalStore(store);
  return updated;
}

// ============================================================================
// Voz del Cliente (voc_entries)
// ============================================================================

export async function getVocEntryById(id: string): Promise<VocEntry | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'voc_entries', id));
    return snap.exists() ? (snap.data() as VocEntry) : null;
  }

  const store = readLocalStore();
  return store.vocEntries[id] ?? null;
}

export async function upsertVocEntry(
  input: Omit<VocEntry, 'created_at' | 'updated_at'> & {
    created_at?: string;
  }
): Promise<VocEntry> {
  const now = new Date().toISOString();
  const existing = await getVocEntryById(input.id);
  const entry: VocEntry = {
    ...(existing ?? {}),
    ...input,
    created_at: existing?.created_at ?? input.created_at ?? now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'voc_entries', entry.id),
      stripUndefined(entry as unknown as Record<string, unknown>)
    );
    return entry;
  }

  const store = readLocalStore();
  store.vocEntries[entry.id] = entry;
  writeLocalStore(store);
  return entry;
}

export async function updateVocEntry(
  id: string,
  patch: Partial<VocEntry>
): Promise<VocEntry | null> {
  const updatedAt = new Date().toISOString();
  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'voc_entries', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({
      ...patch,
      updated_at: updatedAt,
    } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return { ...(existing.data() as VocEntry), ...payload } as VocEntry;
  }

  const store = readLocalStore();
  const existing = store.vocEntries[id];
  if (!existing) return null;
  const updated: VocEntry = {
    ...existing,
    ...patch,
    updated_at: updatedAt,
  };
  store.vocEntries[id] = updated;
  writeLocalStore(store);
  return updated;
}

export async function listVocEntries(maxItems = 200): Promise<VocEntry[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'voc_entries'),
      orderBy('updated_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VocEntry);
  }

  const store = readLocalStore();
  return Object.values(store.vocEntries)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, maxItems);
}

