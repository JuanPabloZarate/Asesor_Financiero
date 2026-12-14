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
  QROrder,
} from '@/types';

interface LocalStoreData {
  sessions: Record<string, ChatSession>;
  messages: Record<string, ChatMessage>;
  orders: Record<string, QROrder>;
  insights: Record<string, ChatInsight>;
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
