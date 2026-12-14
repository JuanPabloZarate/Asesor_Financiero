import fs from 'node:fs';
import path from 'node:path';
import seedEntries from '@/data/treHistory.json';
import { sortTreEntries } from '@/lib/treAudit';
import type { TreAuditResult, TreEntry } from '@/types';

export interface TreLocalStore {
  entries: TreEntry[];
  audits: TreAuditResult[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const TRE_FILE = path.join(DATA_DIR, 'tre-history.json');

const globalForTre = globalThis as typeof globalThis & {
  __treLocalStore?: TreLocalStore;
};

function createSeedStore(): TreLocalStore {
  return {
    entries: sortTreEntries(seedEntries as TreEntry[]),
    audits: [],
  };
}

export function readTreStore(): TreLocalStore {
  if (globalForTre.__treLocalStore) {
    return globalForTre.__treLocalStore;
  }

  try {
    if (fs.existsSync(TRE_FILE)) {
      const raw = fs.readFileSync(TRE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<TreLocalStore>;
      const store: TreLocalStore = {
        entries:
          Array.isArray(parsed.entries) && parsed.entries.length > 0
            ? sortTreEntries(parsed.entries)
            : sortTreEntries(seedEntries as TreEntry[]),
        audits: Array.isArray(parsed.audits) ? parsed.audits : [],
      };
      globalForTre.__treLocalStore = store;
      return store;
    }
  } catch (error) {
    console.warn('[treStore] No se pudo leer .data/tre-history.json; usando semilla en memoria.', error);
  }

  const seeded = createSeedStore();
  writeTreStore(seeded);
  return seeded;
}

export function writeTreStore(store: TreLocalStore): void {
  const normalized: TreLocalStore = {
    entries: sortTreEntries(store.entries),
    audits: store.audits.slice(0, 200),
  };
  globalForTre.__treLocalStore = normalized;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(TRE_FILE, JSON.stringify(normalized, null, 2), 'utf8');
  } catch (error) {
    console.warn('[treStore] No se pudo escribir .data/tre-history.json (modo solo memoria).', error);
  }
}

export function upsertTreEntries(incoming: TreEntry[]): TreLocalStore {
  const store = readTreStore();
  const byPeriod = new Map<string, TreEntry>();

  for (const e of store.entries) {
    byPeriod.set(e.period, e);
  }
  for (const e of incoming) {
    if (/^\d{4}-\d{2}$/.test(e.period)) {
      byPeriod.set(e.period, e);
    }
  }

  const updated: TreLocalStore = {
    ...store,
    entries: sortTreEntries(Array.from(byPeriod.values())),
  };
  writeTreStore(updated);
  return updated;
}

export function saveTreAudit(audit: TreAuditResult): TreLocalStore {
  const store = readTreStore();
  const updated: TreLocalStore = {
    ...store,
    audits: [audit, ...store.audits].slice(0, 200),
  };
  writeTreStore(updated);
  return updated;
}
