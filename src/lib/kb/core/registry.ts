import { apsInsuranceApp } from '@/lib/kb/apps/apsInsurance';
import { asfiNormsApp } from '@/lib/kb/apps/asfiNorms';
import { bankTariffsApp } from '@/lib/kb/apps/bankTariffs';
import { bcbCiexApp } from '@/lib/kb/apps/bcbCiex';
import { googleNewsApp } from '@/lib/kb/apps/googleNews';
import { ley393App } from '@/lib/kb/apps/ley393';
import {
  appendIngestionLog,
  getDomainSnapshot,
  markDomainChecked,
  saveDomainExtraction,
} from '@/lib/kb/core/store';
import type { KbDomainId, KbDomainSnapshot, KnowledgeApp } from '@/lib/kb/core/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyKnowledgeApp = KnowledgeApp<any>;

// Registro central de Mini-Aplicaciones: para escalar con una 7ma base, solo se agrega aquí.
export const KNOWLEDGE_APPS: AnyKnowledgeApp[] = [
  bankTariffsApp,
  asfiNormsApp,
  ley393App,
  bcbCiexApp,
  apsInsuranceApp,
  googleNewsApp,
];

export function getKnowledgeApp(domainId: KbDomainId): AnyKnowledgeApp | undefined {
  return KNOWLEDGE_APPS.find((app) => app.id === domainId);
}

export function getAllDomainSnapshots(): KbDomainSnapshot[] {
  return KNOWLEDGE_APPS.map((app) =>
    getDomainSnapshot(app.id, app.name, app.seedRecords)
  );
}

export async function runWeeklyExtraction(targetDomain?: KbDomainId) {
  const apps = targetDomain
    ? KNOWLEDGE_APPS.filter((a) => a.id === targetDomain)
    : KNOWLEDGE_APPS;

  const results: Array<{
    domainId: KbDomainId;
    name: string;
    changed: boolean;
    status: string;
    recordsCount: number;
    message: string;
  }> = [];

  for (const app of apps) {
    const currentSnapshot = getDomainSnapshot(app.id, app.name, app.seedRecords);
    try {
      const extraction = await app.extractWeekly(currentSnapshot.contentHash);
      const validRecords = app.validateRecords(extraction.records);

      if (!extraction.changed) {
        markDomainChecked(app.id, app.name, app.seedRecords);
        const msg = 'Sin cambios respecto al hash anterior.';
        appendIngestionLog({
          id: `log_${Date.now()}_${app.id}`,
          domainId: app.id,
          runAt: new Date().toISOString(),
          changed: false,
          status: 'no_changes',
          recordsCount: currentSnapshot.publishedCount,
          message: msg,
        });
        results.push({
          domainId: app.id,
          name: app.name,
          changed: false,
          status: 'no_changes',
          recordsCount: currentSnapshot.publishedCount,
          message: msg,
        });
        continue;
      }

      const updated = saveDomainExtraction({
        domainId: app.id,
        name: app.name,
        records: validRecords,
        contentHash: extraction.contentHash,
        autoPublish: app.autoPublishOnSafeUpdate,
        sourceSummary: extraction.sourceSummary,
        seedRecords: app.seedRecords,
      });

      const status = app.autoPublishOnSafeUpdate ? 'ok' : 'draft_pending';
      appendIngestionLog({
        id: `log_${Date.now()}_${app.id}`,
        domainId: app.id,
        runAt: new Date().toISOString(),
        changed: true,
        status,
        recordsCount: validRecords.length,
        message: extraction.sourceSummary,
      });

      results.push({
        domainId: app.id,
        name: app.name,
        changed: true,
        status: updated.status,
        recordsCount: validRecords.length,
        message: extraction.sourceSummary,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inesperado en extractor';
      appendIngestionLog({
        id: `log_${Date.now()}_${app.id}`,
        domainId: app.id,
        runAt: new Date().toISOString(),
        changed: false,
        status: 'error',
        recordsCount: 0,
        message: msg,
      });
      results.push({
        domainId: app.id,
        name: app.name,
        changed: false,
        status: 'error',
        recordsCount: 0,
        message: msg,
      });
    }
  }

  return results;
}
