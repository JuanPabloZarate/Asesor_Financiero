#!/usr/bin/env node
/**
 * Generador CLI de mini-aplicaciones de Base de Conocimiento (KnowledgeApp).
 * Uso:
 *   node scripts/new-kb-app.mjs <slug> "<Nombre legible>"
 * Ejemplo:
 *   node scripts/new-kb-app.mjs cooperativas "Cooperativas de Ahorro y Crédito"
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

function printUsage() {
  console.log(`Uso:
  node scripts/new-kb-app.mjs <slug> "<Nombre legible>" [--force]

Ejemplo:
  node scripts/new-kb-app.mjs cooperativas "Cooperativas de Ahorro y Crédito"`);
}

function toCamelCase(input) {
  return input
    .toLowerCase()
    .replace(/[-_]+([a-z0-9])/g, (_, ch) => ch.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, '');
}

function toPascalCase(input) {
  const camel = toCamelCase(input);
  return camel ? camel.charAt(0).toUpperCase() + camel.slice(1) : '';
}

function toSnakeCase(input) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

function titleFromSlug(slug) {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function escapeSingleQuotes(text) {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

const rawArgs = process.argv.slice(2);
const force = rawArgs.includes('--force');
const positional = rawArgs.filter((arg) => arg !== '--force');

if (positional.length === 0 || positional[0] === '--help' || positional[0] === '-h') {
  printUsage();
  process.exit(positional.length === 0 ? 1 : 0);
}

const rawSlug = positional[0].trim().toLowerCase();
if (!/^[a-z][a-z0-9_-]*$/.test(rawSlug)) {
  console.error(
    `Error: slug inválido "${positional[0]}". Usa solo minúsculas, números, "-" o "_" (debe iniciar con letra).`
  );
  process.exit(1);
}

const domainId = toSnakeCase(rawSlug);
const camelName = toCamelCase(rawSlug);
const pascalName = toPascalCase(rawSlug);
const appVarName = `${camelName}App`;
const recordTypeName = `${pascalName}Record`;
const seedConstName = `SEED_${domainId.toUpperCase()}`;

const displayName =
  positional.slice(1).join(' ').trim() || titleFromSlug(rawSlug);

const rootDir = process.cwd();
const targetDir = path.join(rootDir, 'src', 'lib', 'kb', 'apps');
const targetFile = path.join(targetDir, `${rawSlug}.ts`);

if (fs.existsSync(targetFile) && !force) {
  console.error(
    `Error: ya existe ${path.relative(rootDir, targetFile)}. Usa --force si deseas sobrescribirlo.`
  );
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

const safeName = escapeSingleQuotes(displayName);
const todayIso = new Date().toISOString().slice(0, 10);

const template = `import { computeRecordsHash } from '@/lib/kb/core/store';
import type {
  AppContribution,
  ClientCaseInput,
  KbDomainId,
  KnowledgeApp,
} from '@/lib/kb/core/types';

export interface ${recordTypeName} {
  id: string;
  title: string;
  summary: string;
  impactRule: string;
  sourceUrl: string;
  updatedAt: string;
}

const ${seedConstName}: ${recordTypeName}[] = [
  {
    id: '${domainId}-seed-1',
    title: '${safeName} — Regla base inicial',
    summary: 'Plantilla inicial generada para ${safeName}. Reemplazar con registros reales.',
    impactRule: 'Evaluar condiciones vigentes de ${safeName} aplicables al crédito del cliente.',
    sourceUrl: 'https://www.asfi.gob.bo',
    updatedAt: '${todayIso}',
  },
];

// Nota: agrega '${domainId}' al tipo KbDomainId en src/lib/kb/core/types.ts.
const DOMAIN_ID = '${domainId}' as KbDomainId;

export const ${appVarName}: KnowledgeApp<${recordTypeName}> = {
  id: DOMAIN_ID,
  name: '${safeName}',
  description: 'Base de conocimiento modular para ${safeName}.',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: false,
  seedRecords: ${seedConstName},

  validateRecords(records: unknown[]): ${recordTypeName}[] {
    return records.filter((r): r is ${recordTypeName} => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<${recordTypeName}>;
      return (
        typeof item.id === 'string' &&
        item.id.length > 0 &&
        typeof item.title === 'string' &&
        item.title.length > 0 &&
        typeof item.summary === 'string'
      );
    });
  },

  async extractWeekly(previousHash?: string | null) {
    // TODO: reemplazar por extracción real (fetch/scraping/API) y normalización.
    const records: ${recordTypeName}[] = ${seedConstName};
    const contentHash = computeRecordsHash(records);

    return {
      records,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary: 'Sincronización semanal de ${safeName} (${seedConstName.length} registro base).',
    };
  },

  analyzeCase(input: ClientCaseInput, records: ${recordTypeName}[]): AppContribution {
    const active = records[0] ?? ${seedConstName}[0];

    return {
      domain: DOMAIN_ID,
      domainLabel: '${safeName}',
      findings: [
        \`\${active.title}: \${active.summary} (caso: \${input.bankName}, \${input.creditType}).\`,
      ],
      opportunities: [
        active.impactRule,
      ],
      requirements: [
        'Documentación de respaldo del cliente aplicable a ${safeName}.',
      ],
      changesNeeded: [
        'Verificar si las condiciones actuales del crédito cumplen con ${safeName}.',
      ],
      citations: [
        {
          domain: DOMAIN_ID,
          code: active.id.toUpperCase(),
          title: active.title,
          sourceUrl: active.sourceUrl,
        },
      ],
    };
  },
};
`;

fs.writeFileSync(targetFile, template, 'utf8');

const relPath = path.relative(rootDir, targetFile);
console.log(`Plantilla creada: ${relPath}`);
console.log('');
console.log('1) Agrega el dominio en src/lib/kb/core/types.ts (KbDomainId):');
console.log(`   | '${domainId}'`);
console.log('');
console.log('2) Registra la mini-app en src/lib/kb/core/registry.ts:');
console.log(`   Import: import { ${appVarName} } from '@/lib/kb/apps/${rawSlug}';`);
console.log(`   En KNOWLEDGE_APPS: ${appVarName},`);
