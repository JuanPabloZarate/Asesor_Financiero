import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { KbDomainId, KbDomainSnapshot, KbIngestionLog } from './types';

interface KbStoreState {
  domains: Partial<Record<KbDomainId, KbDomainSnapshot>>;
  logs: KbIngestionLog[];
}

const DATA_DIR = path.join(process.cwd(), '.data', 'kb');
const STORE_FILE = path.join(DATA_DIR, 'kb-store.json');

const globalForKb = globalThis as typeof globalThis & {
  __kbStoreState?: KbStoreState;
};

export function computeRecordsHash(data: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(data))
    .digest('hex')
    .slice(0, 16);
}

function readDiskStore(): KbStoreState {
  if (globalForKb.__kbStoreState) {
    return globalForKb.__kbStoreState;
  }

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<KbStoreState>;
      const state: KbStoreState = {
        domains: parsed.domains ?? {},
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      };
      globalForKb.__kbStoreState = state;
      return state;
    }
  } catch (err) {
    console.warn('[kb/store] Error leyendo .data/kb/kb-store.json, usando memoria:', err);
  }

  const empty: KbStoreState = { domains: {}, logs: [] };
  globalForKb.__kbStoreState = empty;
  return empty;
}

function writeDiskStore(state: KbStoreState): void {
  globalForKb.__kbStoreState = state;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.warn('[kb/store] No se pudo persistir en disco (modo solo memoria):', err);
  }
}

export function getDomainSnapshot<TRecord = unknown>(
  domainId: KbDomainId,
  fallbackName: string,
  seedRecords: TRecord[]
): KbDomainSnapshot<TRecord> {
  const state = readDiskStore();
  const existing = state.domains[domainId] as KbDomainSnapshot<TRecord> | undefined;

  if (existing && Array.isArray(existing.publishedRecords) && existing.publishedRecords.length > 0) {
    return existing;
  }

  const now = new Date().toISOString();
  const seeded: KbDomainSnapshot<TRecord> = {
    domainId,
    name: fallbackName,
    status: 'published',
    contentHash: computeRecordsHash(seedRecords),
    lastCheckedAt: now,
    lastUpdatedAt: now,
    publishedCount: seedRecords.length,
    draftCount: 0,
    publishedRecords: seedRecords,
    draftRecords: [],
    sourceSummary: 'Base inicial verificada (seed)',
  };

  state.domains[domainId] = seeded;
  writeDiskStore(state);
  return seeded;
}

export function saveDomainExtraction<TRecord = unknown>(params: {
  domainId: KbDomainId;
  name: string;
  records: TRecord[];
  contentHash: string;
  autoPublish: boolean;
  sourceSummary: string;
  seedRecords: TRecord[];
}): KbDomainSnapshot<TRecord> {
  const state = readDiskStore();
  const current = getDomainSnapshot<TRecord>(params.domainId, params.name, params.seedRecords);
  const now = new Date().toISOString();

  const updated: KbDomainSnapshot<TRecord> = params.autoPublish
    ? {
        ...current,
        status: 'published',
        contentHash: params.contentHash,
        lastCheckedAt: now,
        lastUpdatedAt: now,
        publishedRecords: params.records,
        publishedCount: params.records.length,
        draftRecords: [],
        draftCount: 0,
        sourceSummary: params.sourceSummary,
      }
    : {
        ...current,
        status: 'draft',
        contentHash: params.contentHash,
        lastCheckedAt: now,
        draftRecords: params.records,
        draftCount: params.records.length,
        sourceSummary: params.sourceSummary,
      };

  state.domains[params.domainId] = updated;
  writeDiskStore(state);
  return updated;
}

export function markDomainChecked(domainId: KbDomainId, name: string, seedRecords: unknown[]): KbDomainSnapshot {
  const state = readDiskStore();
  const current = getDomainSnapshot(domainId, name, seedRecords);
  const updated: KbDomainSnapshot = {
    ...current,
    lastCheckedAt: new Date().toISOString(),
  };
  state.domains[domainId] = updated;
  writeDiskStore(state);
  return updated;
}

export function approveDomainDraft(domainId: KbDomainId): KbDomainSnapshot | null {
  const state = readDiskStore();
  const current = state.domains[domainId];
  if (!current || current.draftRecords.length === 0) return current ?? null;

  const now = new Date().toISOString();
  const updated: KbDomainSnapshot = {
    ...current,
    status: 'published',
    lastUpdatedAt: now,
    publishedRecords: current.draftRecords,
    publishedCount: current.draftRecords.length,
    draftRecords: [],
    draftCount: 0,
  };
  state.domains[domainId] = updated;
  writeDiskStore(state);
  return updated;
}

export function appendIngestionLog(log: KbIngestionLog): void {
  const state = readDiskStore();
  state.logs = [log, ...state.logs].slice(0, 100);
  writeDiskStore(state);
}

export function getIngestionLogs(): KbIngestionLog[] {
  return readDiskStore().logs;
}
