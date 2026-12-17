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
  AIChatConversation,
  AIChatTurn,
  ChatInsight,
  ChatMessage,
  ChatSession,
  ConversationContactInfo,
  ConversationResolutionStatus,
  QROrder,
  ServiceRequest,
} from '@/types';

interface LocalStoreData {
  sessions: Record<string, ChatSession>;
  messages: Record<string, ChatMessage>;
  orders: Record<string, QROrder>;
  insights: Record<string, ChatInsight>;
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
  const firestore = getFirestoreClient();
  if (firestore) {
    const snap = await getDoc(doc(firestore, 'chat_conversations', sessionId));
    return snap.exists() ? (snap.data() as AIChatConversation) : null;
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

  const firestore = getFirestoreClient();
  if (firestore) {
    await setDoc(
      doc(firestore, 'chat_conversations', conversation.id),
      stripUndefined(conversation as unknown as Record<string, unknown>)
    );
    return conversation;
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

