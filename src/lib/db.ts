import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  collection,
  deleteDoc as fsDeleteDoc,
  doc,
  getDoc as fsGetDoc,
  getDocs as fsGetDocs,
  limit as firestoreLimit,
  orderBy,
  query,
  setDoc as fsSetDoc,
  updateDoc as fsUpdateDoc,
  where,
} from 'firebase/firestore';
import { getFirestoreClient, isFirebaseConfigured } from '@/lib/firebase';

const FIRESTORE_OP_TIMEOUT_MS = 2500;
let firestoreCircuitOpenUntil = 0;

function getActiveFirestore() {
  if (Date.now() < firestoreCircuitOpenUntil) return null;
  return getFirestoreClient();
}

function withFirestoreTimeout<T>(promise: Promise<T>, op: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => {
        firestoreCircuitOpenUntil = Date.now() + 60_000;
        reject(new Error(`[db] Firestore ${op} timeout (${FIRESTORE_OP_TIMEOUT_MS}ms)`));
      }, FIRESTORE_OP_TIMEOUT_MS)
    ),
  ]);
}

const getDoc: typeof fsGetDoc = ((ref: Parameters<typeof fsGetDoc>[0]) =>
  withFirestoreTimeout(fsGetDoc(ref), 'getDoc')) as typeof fsGetDoc;
const getDocs: typeof fsGetDocs = ((q: Parameters<typeof fsGetDocs>[0]) =>
  withFirestoreTimeout(fsGetDocs(q), 'getDocs')) as typeof fsGetDocs;
const setDoc: typeof fsSetDoc = ((...args: Parameters<typeof fsSetDoc>) =>
  withFirestoreTimeout(fsSetDoc(...args), 'setDoc')) as typeof fsSetDoc;
const updateDoc: typeof fsUpdateDoc = ((...args: Parameters<typeof fsUpdateDoc>) =>
  withFirestoreTimeout(fsUpdateDoc(...args), 'updateDoc')) as typeof fsUpdateDoc;
const deleteDoc: typeof fsDeleteDoc = ((ref: Parameters<typeof fsDeleteDoc>[0]) =>
  withFirestoreTimeout(fsDeleteDoc(ref), 'deleteDoc')) as typeof fsDeleteDoc;
import type {
  AIChatConversation,
  AIChatTurn,
  ChatInsight,
  ChatMessage,
  ChatSession,
  ConversationContactInfo,
  ConversationResolutionStatus,
  KnowledgeBaseItem,
  ProcessRequest,
  QROrder,
  ServiceRequest,
  VocEntry,
} from '@/types';
import {
  BOLIVIA_BANKS,
  CACHED_QUICK_REPLIES,
  COMPLETE_ADVISORY_PRODUCT,
  COURSE_PRODUCT,
  EXPRESS_PRODUCT,
  FAQ_ITEMS,
  FINANCIAL_NEWS_BOLIVIA,
  PLAYBOOK_NODES,
  SECURITY_PRODUCT,
} from '@/data/knowledgeBase';

interface LocalStoreData {
  sessions: Record<string, ChatSession>;
  messages: Record<string, ChatMessage>;
  orders: Record<string, QROrder>;
  insights: Record<string, ChatInsight>;
  processRequests: Record<string, ProcessRequest>;
  knowledgeBase: Record<string, KnowledgeBaseItem>;
  vocEntries: Record<string, VocEntry>;
  conversations: Record<string, AIChatConversation>;
  serviceRequests: Record<string, ServiceRequest>;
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
    conversations: {},
    serviceRequests: {},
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
        conversations: parsed.conversations ?? {},
        serviceRequests: parsed.serviceRequests ?? {},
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

function cleanValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.filter((v) => v !== undefined).map(cleanValue);
  }
  if (val !== null && typeof val === 'object') {
    return stripUndefined(val as Record<string, unknown>);
  }
  return val;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = cleanValue(value);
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

export function generateRequestCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `REQ-${num}`;
}

export function getStorageBackend(): 'firestore' | 'local' {
  return isFirebaseConfigured && getFirestoreClient() ? 'firestore' : 'local';
}

const TEST_TEXT_REGEX = /\b(prueba|pruebas|test|testing|demo|qa|dummy|sandbox)\b/i;
const TEST_PHONE_REGEX = /(000000|123456|999999|70000000|111111)/;

export function detectIsTestRecord(fields: {
  isTest?: boolean | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  anonymous_id?: string | null;
  utm_source?: string | null;
  utm_campaign?: string | null;
  summary?: string | null;
  message?: string | null;
  case_description?: string | null;
  receipt_note?: string | null;
  tags?: string[] | null;
}): boolean {
  if (fields.isTest === true) return true;
  if (fields.isTest === false) return false;

  const phone = (fields.customer_phone ?? '').replace(/\s+/g, '');
  if (phone && TEST_PHONE_REGEX.test(phone)) return true;

  const textCandidates = [
    fields.customer_name,
    fields.anonymous_id,
    fields.utm_source,
    fields.utm_campaign,
    fields.summary,
    fields.message,
    fields.case_description,
    fields.receipt_note,
    ...(fields.tags ?? []),
  ];

  for (const candidate of textCandidates) {
    if (candidate && TEST_TEXT_REGEX.test(candidate)) {
      return true;
    }
  }

  return false;
}

export function buildDedupKey(parts: Array<string | number | null | undefined>): string {
  const normalized = parts
    .map((p) => String(p ?? '').trim().toLowerCase())
    .join('|');
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex').slice(0, 24);
}

function isWithinDedupWindow(createdAtIso: string, windowMs: number): boolean {
  const ts = Date.parse(createdAtIso);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= windowMs;
}

// ============================================================================
// Sessions (chat_sessions)
// ============================================================================

export async function createSession(
  input: Omit<ChatSession, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<ChatSession> {
  const now = new Date().toISOString();
  const isTest = detectIsTestRecord({
    isTest: input.isTest,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    anonymous_id: input.anonymous_id,
    utm_source: input.utm_source,
    utm_campaign: input.utm_campaign,
  });
  const session: ChatSession = {
    ...input,
    isTest,
    id: input.id ?? generateId(),
    created_at: now,
    updated_at: now,
  };

  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      await setDoc(doc(firestore, 'chat_sessions', session.id), stripUndefined(session as unknown as Record<string, unknown>));
      return session;
    } catch (err) {
      console.warn('[db] createSession Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  store.sessions[session.id] = session;
  writeLocalStore(store);
  return session;
}

export async function getSessionById(id: string): Promise<ChatSession | null> {
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const snap = await getDoc(doc(firestore, 'chat_sessions', id));
      return snap.exists() ? (snap.data() as ChatSession) : null;
    } catch (err) {
      console.warn('[db] getSessionById Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  return store.sessions[id] ?? null;
}

export async function getSessionByCode(sessionCode: string): Promise<ChatSession | null> {
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const q = query(
        collection(firestore, 'chat_sessions'),
        where('session_code', '==', sessionCode),
        firestoreLimit(1)
      );
      const snap = await getDocs(q);
      return snap.empty ? null : (snap.docs[0].data() as ChatSession);
    } catch (err) {
      console.warn('[db] getSessionByCode Firestore fallback:', err);
    }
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
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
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
    } catch (err) {
      console.warn('[db] getLatestSessionByAnonymousId Firestore fallback:', err);
    }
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
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const ref = doc(firestore, 'chat_sessions', id);
      const existing = await getDoc(ref);
      if (!existing.exists()) return null;
      const payload = stripUndefined({ ...patch, updated_at: updatedAt } as Record<string, unknown>);
      await updateDoc(ref, payload);
      return { ...(existing.data() as ChatSession), ...payload } as ChatSession;
    } catch (err) {
      console.warn('[db] updateSession Firestore fallback:', err);
    }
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
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const q = query(
        collection(firestore, 'chat_sessions'),
        orderBy('updated_at', 'desc'),
        firestoreLimit(maxItems)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ChatSession);
    } catch (err) {
      console.warn('[db] listSessions Firestore fallback:', err);
    }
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

  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      await setDoc(
        doc(firestore, 'chat_messages', message.id),
        stripUndefined(message as unknown as Record<string, unknown>)
      );
      return message;
    } catch (err) {
      console.warn('[db] addMessage Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  store.messages[message.id] = message;
  writeLocalStore(store);
  return message;
}

export async function listMessagesBySession(
  sessionId: string
): Promise<ChatMessage[]> {
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const q = query(
        collection(firestore, 'chat_messages'),
        where('session_id', '==', sessionId),
        orderBy('created_at', 'asc')
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ChatMessage);
    } catch (err) {
      console.warn('[db] listMessagesBySession Firestore fallback:', err);
    }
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
  const dedupKey =
    input.dedupKey ??
    buildDedupKey([
      input.customer_phone ?? input.session_id,
      input.bank_name ?? '',
      input.amount_bs,
    ]);

  const isTest = detectIsTestRecord({
    isTest: input.isTest,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    case_description: input.case_description,
    receipt_note: input.receipt_note,
  });

  const DEDUP_WINDOW_MS = 15 * 60 * 1000;
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'qr_orders'),
      where('dedupKey', '==', dedupKey),
      firestoreLimit(5)
    );
    const snap = await getDocs(q);
    const existing = snap.docs
      .map((d) => d.data() as QROrder)
      .find((o) => isWithinDedupWindow(o.created_at, DEDUP_WINDOW_MS));
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const order: QROrder = {
      ...input,
      isTest,
      dedupKey,
      id: input.id ?? generateId(),
      created_at: now,
      updated_at: now,
    };
    await setDoc(
      doc(firestore, 'qr_orders', order.id),
      stripUndefined(order as unknown as Record<string, unknown>)
    );
    return order;
  }

  const store = readLocalStore();
  const existingLocal = Object.values(store.orders).find(
    (o) =>
      o.dedupKey === dedupKey && isWithinDedupWindow(o.created_at, DEDUP_WINDOW_MS)
  );
  if (existingLocal) {
    return existingLocal;
  }

  const now = new Date().toISOString();
  const order: QROrder = {
    ...input,
    isTest,
    dedupKey,
    id: input.id ?? generateId(),
    created_at: now,
    updated_at: now,
  };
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
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const q = query(
        collection(firestore, 'qr_orders'),
        where('session_id', '==', sessionId),
        orderBy('created_at', 'desc'),
        firestoreLimit(1)
      );
      const snap = await getDocs(q);
      return snap.empty ? null : (snap.docs[0].data() as QROrder);
    } catch (err) {
      console.warn('[db] getOrderBySessionId Firestore fallback:', err);
    }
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

export async function countActiveOrdersByProductSlug(
  productSlug: string
): Promise<number> {
  const normalizedSlug = productSlug.trim();
  if (!normalizedSlug) return 0;

  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const q = query(
        collection(firestore, 'qr_orders'),
        where('product_id', '==', normalizedSlug)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as QROrder)
        .filter((o) => o.status !== 'rejected' && o.isTest !== true).length;
    } catch (err) {
      console.warn('[db] countActiveOrdersByProductSlug Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  return Object.values(store.orders).filter(
    (o) =>
      o.product_id === normalizedSlug &&
      o.status !== 'rejected' &&
      o.isTest !== true
  ).length;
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

  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      await setDoc(
        doc(firestore, 'chat_insights', insight.id),
        stripUndefined(insight as unknown as Record<string, unknown>)
      );
      return insight;
    } catch (err) {
      console.warn('[db] upsertInsight Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  store.insights[insight.id] = insight;
  writeLocalStore(store);
  return insight;
}

export async function getInsightBySessionId(
  sessionId: string
): Promise<ChatInsight | null> {
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const q = query(
        collection(firestore, 'chat_insights'),
        where('session_id', '==', sessionId),
        firestoreLimit(1)
      );
      const snap = await getDocs(q);
      return snap.empty ? null : (snap.docs[0].data() as ChatInsight);
    } catch (err) {
      console.warn('[db] getInsightBySessionId Firestore fallback:', err);
    }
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
  const dedupKey =
    input.dedupKey ??
    buildDedupKey([
      input.session_id ?? input.customer_phone ?? 'anon',
      input.type,
      input.bank_name ?? '',
      input.summary.slice(0, 80),
    ]);

  const isTest = detectIsTestRecord({
    isTest: input.isTest,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    summary: input.summary,
  });

  const DEDUP_WINDOW_MS = 15 * 60 * 1000;
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'process_requests'),
      where('dedupKey', '==', dedupKey),
      firestoreLimit(5)
    );
    const snap = await getDocs(q);
    const existing = snap.docs
      .map((d) => d.data() as ProcessRequest)
      .find((r) => isWithinDedupWindow(r.created_at, DEDUP_WINDOW_MS));
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const item: ProcessRequest = {
      ...input,
      isTest,
      dedupKey,
      id: input.id ?? generateId(),
      created_at: now,
      updated_at: now,
    };
    await setDoc(
      doc(firestore, 'process_requests', item.id),
      stripUndefined(item as unknown as Record<string, unknown>)
    );
    return item;
  }

  const store = readLocalStore();
  const existingLocal = Object.values(store.processRequests).find(
    (r) =>
      r.dedupKey === dedupKey && isWithinDedupWindow(r.created_at, DEDUP_WINDOW_MS)
  );
  if (existingLocal) {
    return existingLocal;
  }

  const now = new Date().toISOString();
  const item: ProcessRequest = {
    ...input,
    isTest,
    dedupKey,
    id: input.id ?? generateId(),
    created_at: now,
    updated_at: now,
  };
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

  items.push({
    id: 'kb_product_curso_seguridad',
    slug: COURSE_PRODUCT.slug,
    title: `${COURSE_PRODUCT.name} (Bs. ${COURSE_PRODUCT.price_bs})`,
    category: 'producto',
    summary: COURSE_PRODUCT.subtitle ?? COURSE_PRODUCT.knowledge_base.summary,
    content: [
      COURSE_PRODUCT.knowledge_base.summary,
      '',
      'Beneficios:',
      ...COURSE_PRODUCT.knowledge_base.benefits.map((b) => `- ${b}`),
      '',
      'Incluye:',
      ...COURSE_PRODUCT.knowledge_base.includes.map((i) => `- ${i}`),
      '',
      `Entrega: ${COURSE_PRODUCT.knowledge_base.deliveryTime}`,
      `Garantía: ${COURSE_PRODUCT.knowledge_base.guarantee}`,
    ].join('\n'),
    status: 'activo',
    tags: ['producto', 'curso-seguridad-bancaria', 'asfi', 'bs-89'],
    notes: 'Curso en vivo 3 horas (1.º gratis, 2-6 al 50%, resto Bs 89, máx. 50 cupos).',
    source: 'src/data/knowledgeBase.ts#COURSE_PRODUCT',
    updated_by: 'sistema',
    created_at: now,
    updated_at: now,
  });

  items.push({
    id: 'kb_product_asesoria_completa_asfi',
    slug: COMPLETE_ADVISORY_PRODUCT.slug,
    title: `${COMPLETE_ADVISORY_PRODUCT.name} (Bs. ${COMPLETE_ADVISORY_PRODUCT.price_bs})`,
    category: 'producto',
    summary:
      COMPLETE_ADVISORY_PRODUCT.subtitle ??
      COMPLETE_ADVISORY_PRODUCT.knowledge_base.summary,
    content: [
      COMPLETE_ADVISORY_PRODUCT.knowledge_base.summary,
      '',
      'Beneficios:',
      ...COMPLETE_ADVISORY_PRODUCT.knowledge_base.benefits.map((b) => `- ${b}`),
      '',
      'Incluye:',
      ...COMPLETE_ADVISORY_PRODUCT.knowledge_base.includes.map((i) => `- ${i}`),
      '',
      `Entrega: ${COMPLETE_ADVISORY_PRODUCT.knowledge_base.deliveryTime}`,
      `Garantía: ${COMPLETE_ADVISORY_PRODUCT.knowledge_base.guarantee}`,
    ].join('\n'),
    status: 'activo',
    tags: ['producto', 'asesoria-completa-asfi', 'asfi', 'bs-189'],
    notes: 'Servicio de Asesoría Completa 1 a 1: Defensa Banco y ASFI (Bs 189).',
    source: 'src/data/knowledgeBase.ts#COMPLETE_ADVISORY_PRODUCT',
    updated_by: 'sistema',
    created_at: now,
    updated_at: now,
  });

  items.push({
    id: 'kb_product_seguridad_asfi',
    slug: SECURITY_PRODUCT.slug,
    title: `${SECURITY_PRODUCT.name} (Bs. ${SECURITY_PRODUCT.price_bs})`,
    category: 'producto',
    summary: SECURITY_PRODUCT.subtitle ?? SECURITY_PRODUCT.knowledge_base.summary,
    content: [
      SECURITY_PRODUCT.knowledge_base.summary,
      '',
      'Beneficios:',
      ...SECURITY_PRODUCT.knowledge_base.benefits.map((b) => `- ${b}`),
      '',
      'Incluye:',
      ...SECURITY_PRODUCT.knowledge_base.includes.map((i) => `- ${i}`),
      '',
      `Entrega: ${SECURITY_PRODUCT.knowledge_base.deliveryTime}`,
      `Garantía: ${SECURITY_PRODUCT.knowledge_base.guarantee}`,
    ].join('\n'),
    status: 'activo',
    tags: ['producto', 'seguridad-bancaria', 'asfi', 'bs-89'],
    notes: 'Asesoría de seguridad bancaria y defensa ASFI (50 cupos).',
    source: 'src/data/knowledgeBase.ts#SECURITY_PRODUCT',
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
  const dedupKey =
    input.dedupKey ??
    buildDedupKey([
      input.source,
      input.session_id ?? input.order_id ?? input.customer_phone ?? 'anon',
      input.message.slice(0, 100),
    ]);
  const isTest = detectIsTestRecord({
    isTest: input.isTest,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    message: input.message,
    tags: input.tags,
  });

  const existing = await getVocEntryById(input.id);
  const DEDUP_WINDOW_MS = 15 * 60 * 1000;

  const firestore = getFirestoreClient();
  if (!existing) {
    if (firestore) {
      const q = query(
        collection(firestore, 'voc_entries'),
        where('dedupKey', '==', dedupKey),
        firestoreLimit(5)
      );
      const snap = await getDocs(q);
      const dup = snap.docs
        .map((d) => d.data() as VocEntry)
        .find((v) => isWithinDedupWindow(v.created_at, DEDUP_WINDOW_MS));
      if (dup) return dup;
    } else {
      const store = readLocalStore();
      const dup = Object.values(store.vocEntries).find(
        (v) =>
          v.dedupKey === dedupKey && isWithinDedupWindow(v.created_at, DEDUP_WINDOW_MS)
      );
      if (dup) return dup;
    }
  }

  const entry: VocEntry = {
    ...(existing ?? {}),
    ...input,
    isTest: existing?.isTest ?? isTest,
    dedupKey: existing?.dedupKey ?? dedupKey,
    created_at: existing?.created_at ?? input.created_at ?? now,
    updated_at: now,
  };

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

// ============================================================================
// Purge Test Records (preserves knowledge_base_items)
// ============================================================================

export interface PurgeTestResult {
  purgedSessions: number;
  purgedMessages: number;
  purgedInsights: number;
  purgedOrders: number;
  purgedProcessRequests: number;
  purgedVocEntries: number;
  totalPurged: number;
}

export async function purgeTestRecords(): Promise<PurgeTestResult> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const [sessionsSnap, ordersSnap, reqsSnap, vocSnap] = await Promise.all([
      getDocs(collection(firestore, 'chat_sessions')),
      getDocs(collection(firestore, 'qr_orders')),
      getDocs(collection(firestore, 'process_requests')),
      getDocs(collection(firestore, 'voc_entries')),
    ]);

    const testSessionIds = new Set<string>();
    const deletes: Promise<void>[] = [];
    let purgedSessions = 0;
    let purgedMessages = 0;
    let purgedInsights = 0;
    let purgedOrders = 0;
    let purgedProcessRequests = 0;
    let purgedVocEntries = 0;

    for (const d of sessionsSnap.docs) {
      const s = d.data() as ChatSession;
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
        deletes.push(deleteDoc(d.ref));
        purgedSessions += 1;
      }
    }

    for (const d of ordersSnap.docs) {
      const o = d.data() as QROrder;
      if (
        testSessionIds.has(o.session_id) ||
        detectIsTestRecord({
          isTest: o.isTest,
          customer_name: o.customer_name,
          customer_phone: o.customer_phone,
          case_description: o.case_description,
          receipt_note: o.receipt_note,
        })
      ) {
        deletes.push(deleteDoc(d.ref));
        purgedOrders += 1;
      }
    }

    for (const d of reqsSnap.docs) {
      const r = d.data() as ProcessRequest;
      if (
        (r.session_id && testSessionIds.has(r.session_id)) ||
        detectIsTestRecord({
          isTest: r.isTest,
          customer_name: r.customer_name,
          customer_phone: r.customer_phone,
          summary: r.summary,
        })
      ) {
        deletes.push(deleteDoc(d.ref));
        purgedProcessRequests += 1;
      }
    }

    for (const d of vocSnap.docs) {
      const v = d.data() as VocEntry;
      if (
        (v.session_id && testSessionIds.has(v.session_id)) ||
        detectIsTestRecord({
          isTest: v.isTest,
          customer_name: v.customer_name,
          customer_phone: v.customer_phone,
          message: v.message,
          tags: v.tags,
        })
      ) {
        deletes.push(deleteDoc(d.ref));
        purgedVocEntries += 1;
      }
    }

    if (testSessionIds.size > 0) {
      const [msgsSnap, insightsSnap] = await Promise.all([
        getDocs(collection(firestore, 'chat_messages')),
        getDocs(collection(firestore, 'chat_insights')),
      ]);
      for (const d of msgsSnap.docs) {
        const m = d.data() as ChatMessage;
        if (testSessionIds.has(m.session_id)) {
          deletes.push(deleteDoc(d.ref));
          purgedMessages += 1;
        }
      }
      for (const d of insightsSnap.docs) {
        const ins = d.data() as ChatInsight;
        if (testSessionIds.has(ins.session_id)) {
          deletes.push(deleteDoc(d.ref));
          purgedInsights += 1;
        }
      }
    }

    await Promise.all(deletes);
    return {
      purgedSessions,
      purgedMessages,
      purgedInsights,
      purgedOrders,
      purgedProcessRequests,
      purgedVocEntries,
      totalPurged:
        purgedSessions +
        purgedMessages +
        purgedInsights +
        purgedOrders +
        purgedProcessRequests +
        purgedVocEntries,
    };
  }

  const store = readLocalStore();
  const testSessionIds = new Set<string>();
  let purgedSessions = 0;
  let purgedMessages = 0;
  let purgedInsights = 0;
  let purgedOrders = 0;
  let purgedProcessRequests = 0;
  let purgedVocEntries = 0;

  for (const [id, s] of Object.entries(store.sessions)) {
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
      delete store.sessions[id];
      purgedSessions += 1;
    }
  }

  for (const [id, m] of Object.entries(store.messages)) {
    if (testSessionIds.has(m.session_id)) {
      delete store.messages[id];
      purgedMessages += 1;
    }
  }

  for (const [id, ins] of Object.entries(store.insights)) {
    if (testSessionIds.has(ins.session_id)) {
      delete store.insights[id];
      purgedInsights += 1;
    }
  }

  for (const [id, o] of Object.entries(store.orders)) {
    if (
      testSessionIds.has(o.session_id) ||
      detectIsTestRecord({
        isTest: o.isTest,
        customer_name: o.customer_name,
        customer_phone: o.customer_phone,
        case_description: o.case_description,
        receipt_note: o.receipt_note,
      })
    ) {
      delete store.orders[id];
      purgedOrders += 1;
    }
  }

  for (const [id, r] of Object.entries(store.processRequests)) {
    if (
      (r.session_id && testSessionIds.has(r.session_id)) ||
      detectIsTestRecord({
        isTest: r.isTest,
        customer_name: r.customer_name,
        customer_phone: r.customer_phone,
        summary: r.summary,
      })
    ) {
      delete store.processRequests[id];
      purgedProcessRequests += 1;
    }
  }

  for (const [id, v] of Object.entries(store.vocEntries)) {
    if (
      (v.session_id && testSessionIds.has(v.session_id)) ||
      detectIsTestRecord({
        isTest: v.isTest,
        customer_name: v.customer_name,
        customer_phone: v.customer_phone,
        message: v.message,
        tags: v.tags,
      })
    ) {
      delete store.vocEntries[id];
      purgedVocEntries += 1;
    }
  }

  writeLocalStore(store);
  return {
    purgedSessions,
    purgedMessages,
    purgedInsights,
    purgedOrders,
    purgedProcessRequests,
    purgedVocEntries,
    totalPurged:
      purgedSessions +
      purgedMessages +
      purgedInsights +
      purgedOrders +
      purgedProcessRequests +
      purgedVocEntries,
  };
}

// ============================================================================
// AI Chat Conversations (chat_conversations)
// ============================================================================

export interface UpsertConversationTurnInput {
  sessionId: string;
  anonymousId?: string | null;
  turns: Array<
    Omit<AIChatTurn, 'id' | 'created_at'> & { id?: string; created_at?: string }
  >;
  requiresAdvisor?: boolean;
  qualificationReason?: string | null;
  serviceInterest?: string | null;
  recommendedService?: string | null;
  allowWhatsAppRedirect?: boolean;
  quickAnalysisSummary?: string | null;
  guardrailBlocked?: boolean;
  guardrailReason?: string | null;
  contactInfo?: ConversationContactInfo | null;
  requestId?: string | null;
  orderCode?: string | null;
}

export async function getConversationBySessionId(
  sessionId: string
): Promise<AIChatConversation | null> {
  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      const snap = await getDoc(doc(firestore, 'chat_conversations', sessionId));
      return snap.exists() ? (snap.data() as AIChatConversation) : null;
    } catch (err) {
      console.warn('[db] getConversationBySessionId Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  return store.conversations[sessionId] ?? null;
}

export async function upsertConversationTurn(
  input: UpsertConversationTurnInput
): Promise<AIChatConversation> {
  const now = new Date().toISOString();
  const existing = await getConversationBySessionId(input.sessionId);

  const normalizedTurns: AIChatTurn[] = input.turns.map((turn) => ({
    ...turn,
    id: turn.id ?? generateId(),
    created_at: turn.created_at ?? now,
  }));

  const messages = [...(existing?.messages ?? []), ...normalizedTurns];
  const lastMessageAt =
    normalizedTurns[normalizedTurns.length - 1]?.created_at ??
    existing?.last_message_at ??
    now;

  const mergedContactInfo: ConversationContactInfo | null =
    input.contactInfo || existing?.contactInfo
      ? {
          ...(existing?.contactInfo ?? {}),
          ...(input.contactInfo ?? {}),
        }
      : null;

  const conversation: AIChatConversation = {
    id: input.sessionId,
    sessionId: input.sessionId,
    anonymousId: input.anonymousId ?? existing?.anonymousId ?? null,
    messages,
    messageCount: messages.length,
    guardrailBlockedCount:
      (existing?.guardrailBlockedCount ?? 0) + (input.guardrailBlocked ? 1 : 0),
    lastGuardrailReason: input.guardrailBlocked
      ? (input.guardrailReason ?? existing?.lastGuardrailReason ?? null)
      : (existing?.lastGuardrailReason ?? null),
    requiresAdvisor:
      Boolean(existing?.requiresAdvisor) || Boolean(input.requiresAdvisor),
    qualificationReason:
      input.qualificationReason ?? existing?.qualificationReason ?? null,
    serviceInterest:
      input.serviceInterest ?? existing?.serviceInterest ?? null,
    recommendedService:
      input.recommendedService ?? existing?.recommendedService ?? null,
    allowWhatsAppRedirect:
      Boolean(existing?.allowWhatsAppRedirect) ||
      Boolean(input.allowWhatsAppRedirect),
    quickAnalysisSummary:
      input.quickAnalysisSummary ?? existing?.quickAnalysisSummary ?? null,
    resolutionStatus: existing?.resolutionStatus ?? 'pending',
    resolutionNotes: existing?.resolutionNotes ?? null,
    resolvedBy: existing?.resolvedBy ?? null,
    resolvedAt: existing?.resolvedAt ?? null,
    contactInfo: mergedContactInfo,
    requestId: input.requestId ?? existing?.requestId ?? null,
    orderCode: input.orderCode ?? existing?.orderCode ?? null,
    created_at: existing?.created_at ?? now,
    updated_at: now,
    last_message_at: lastMessageAt,
  };

  const firestore = getActiveFirestore();
  if (firestore) {
    try {
      await setDoc(
        doc(firestore, 'chat_conversations', conversation.id),
        stripUndefined(conversation as unknown as Record<string, unknown>)
      );
      return conversation;
    } catch (err) {
      console.warn('[db] upsertConversationTurn Firestore fallback:', err);
    }
  }

  const store = readLocalStore();
  store.conversations[conversation.id] = conversation;
  writeLocalStore(store);
  return conversation;
}

export async function updateConversationResolution(
  sessionId: string,
  patch: {
    resolutionStatus: ConversationResolutionStatus;
    resolutionNotes?: string | null;
    resolvedBy?: string | null;
  }
): Promise<AIChatConversation | null> {
  const now = new Date().toISOString();
  const resolvedAt = patch.resolutionStatus === 'resolved' ? now : null;

  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'chat_conversations', sessionId);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({
      resolutionStatus: patch.resolutionStatus,
      resolutionNotes:
        patch.resolutionNotes !== undefined
          ? patch.resolutionNotes
          : (existing.data() as AIChatConversation).resolutionNotes ?? null,
      resolvedBy:
        patch.resolvedBy !== undefined
          ? patch.resolvedBy
          : (existing.data() as AIChatConversation).resolvedBy ?? null,
      resolvedAt,
      updated_at: now,
    } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return {
      ...(existing.data() as AIChatConversation),
      ...payload,
    } as AIChatConversation;
  }

  const store = readLocalStore();
  const existing = store.conversations[sessionId];
  if (!existing) return null;
  const updated: AIChatConversation = {
    ...existing,
    resolutionStatus: patch.resolutionStatus,
    resolutionNotes:
      patch.resolutionNotes !== undefined
        ? patch.resolutionNotes
        : existing.resolutionNotes ?? null,
    resolvedBy:
      patch.resolvedBy !== undefined
        ? patch.resolvedBy
        : existing.resolvedBy ?? null,
    resolvedAt,
    updated_at: now,
  };
  store.conversations[sessionId] = updated;
  writeLocalStore(store);
  return updated;
}

export async function linkRequestToConversation(
  sessionId: string,
  data: {
    requestId: string;
    orderCode?: string | null;
    serviceInterest?: string | null;
    contactInfo?: ConversationContactInfo | null;
    requiresAdvisor?: boolean;
    qualificationReason?: string | null;
  }
): Promise<AIChatConversation | null> {
  const existing = await getConversationBySessionId(sessionId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const mergedContact: ConversationContactInfo | null =
    data.contactInfo || existing.contactInfo
      ? {
          ...(existing.contactInfo ?? {}),
          ...(data.contactInfo ?? {}),
        }
      : null;

  const patch: Partial<AIChatConversation> = {
    requestId: data.requestId,
    orderCode: data.orderCode ?? existing.orderCode ?? null,
    serviceInterest: data.serviceInterest ?? existing.serviceInterest ?? null,
    contactInfo: mergedContact,
    requiresAdvisor:
      data.requiresAdvisor !== undefined
        ? Boolean(data.requiresAdvisor) || existing.requiresAdvisor
        : existing.requiresAdvisor,
    qualificationReason:
      data.qualificationReason ?? existing.qualificationReason ?? null,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'chat_conversations', sessionId);
    const payload = stripUndefined(patch as Record<string, unknown>);
    await updateDoc(ref, payload);
    return { ...existing, ...payload } as AIChatConversation;
  }

  const store = readLocalStore();
  const updated: AIChatConversation = { ...existing, ...patch };
  store.conversations[sessionId] = updated;
  writeLocalStore(store);
  return updated;
}

export async function listConversations(options?: {
  requiresAdvisorOnly?: boolean;
  resolutionStatus?: ConversationResolutionStatus;
  maxItems?: number;
}): Promise<AIChatConversation[]> {
  const maxItems = options?.maxItems ?? 100;
  const requiresAdvisorOnly = options?.requiresAdvisorOnly ?? false;
  const resolutionStatus = options?.resolutionStatus;

  const firestore = getFirestoreClient();
  if (firestore) {
    const constraints = [];
    if (requiresAdvisorOnly) {
      constraints.push(where('requiresAdvisor', '==', true));
    }
    if (resolutionStatus) {
      constraints.push(where('resolutionStatus', '==', resolutionStatus));
    }
    constraints.push(orderBy('updated_at', 'desc'));
    constraints.push(firestoreLimit(maxItems));

    const q = query(collection(firestore, 'chat_conversations'), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AIChatConversation);
  }

  const store = readLocalStore();
  return Object.values(store.conversations)
    .filter((c) => {
      if (requiresAdvisorOnly && !c.requiresAdvisor) return false;
      if (resolutionStatus && c.resolutionStatus !== resolutionStatus) return false;
      return true;
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, maxItems);
}

// ============================================================================
// Specialized Service Requests (service_requests)
// ============================================================================

export async function createServiceRequest(
  input: Omit<
    ServiceRequest,
    'id' | 'request_code' | 'created_at' | 'updated_at'
  > & { id?: string; request_code?: string }
): Promise<ServiceRequest> {
  const now = new Date().toISOString();
  const request: ServiceRequest = {
    ...input,
    id: input.id ?? generateId(),
    request_code: input.request_code ?? generateRequestCode(),
    created_at: now,
    updated_at: now,
  };

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'service_requests', request.id),
      stripUndefined(request as unknown as Record<string, unknown>)
    );
    return request;
  }

  const store = readLocalStore();
  store.serviceRequests[request.id] = request;
  writeLocalStore(store);
  return request;
}

export async function getServiceRequestById(
  id: string
): Promise<ServiceRequest | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'service_requests', id));
    return snap.exists() ? (snap.data() as ServiceRequest) : null;
  }

  const store = readLocalStore();
  return store.serviceRequests[id] ?? null;
}

export async function getServiceRequestByCode(
  requestCode: string
): Promise<ServiceRequest | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'service_requests'),
      where('request_code', '==', requestCode),
      firestoreLimit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as ServiceRequest);
  }

  const store = readLocalStore();
  return (
    Object.values(store.serviceRequests).find(
      (r) => r.request_code === requestCode
    ) ?? null
  );
}

export async function getServiceRequestBySessionId(
  sessionId: string
): Promise<ServiceRequest | null> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'service_requests'),
      where('session_id', '==', sessionId),
      orderBy('created_at', 'desc'),
      firestoreLimit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as ServiceRequest);
  }

  const store = readLocalStore();
  const matching = Object.values(store.serviceRequests)
    .filter((r) => r.session_id === sessionId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return matching[0] ?? null;
}

export async function updateServiceRequest(
  id: string,
  patch: Partial<ServiceRequest>
): Promise<ServiceRequest | null> {
  const updatedAt = new Date().toISOString();
  const firestore = getFirestoreClient();
  if (firestore) {
    const ref = doc(firestore, 'service_requests', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) return null;
    const payload = stripUndefined({
      ...patch,
      updated_at: updatedAt,
    } as Record<string, unknown>);
    await updateDoc(ref, payload);
    return { ...(existing.data() as ServiceRequest), ...payload } as ServiceRequest;
  }

  const store = readLocalStore();
  const existing = store.serviceRequests[id];
  if (!existing) return null;
  const updated: ServiceRequest = {
    ...existing,
    ...patch,
    updated_at: updatedAt,
  };
  store.serviceRequests[id] = updated;
  writeLocalStore(store);
  return updated;
}

export async function listServiceRequests(
  maxItems = 100
): Promise<ServiceRequest[]> {
  const firestore = getFirestoreClient();
  if (firestore) {
    const q = query(
      collection(firestore, 'service_requests'),
      orderBy('created_at', 'desc'),
      firestoreLimit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceRequest);
  }

  const store = readLocalStore();
  return Object.values(store.serviceRequests)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, maxItems);
}



