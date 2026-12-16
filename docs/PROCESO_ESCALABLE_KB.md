# Proceso Escalable de Bases de Conocimiento (KB)

El motor de conocimiento vive en `src/lib/kb/` y separa el **núcleo común** (`src/lib/kb/core/`) de cada **mini-aplicación independiente** (`src/lib/kb/apps/`). Actualmente operan 6 mini-apps registradas en `src/lib/kb/core/registry.ts`.

---

## 1. Flujo semanal automático (Vercel Cron)

En `vercel.json` está configurado el cron semanal:

```json
{
  "path": "/api/cron/kb-weekly",
  "schedule": "0 10 * * 1"
}
```

- **Horario:** todos los **lunes a las 06:00 hora Bolivia** (`10:00 UTC`).
- **Qué ejecuta:** `GET /api/cron/kb-weekly` invoca `runWeeklyExtraction()` en `src/lib/kb/core/registry.ts` sobre todas las mini-apps registradas.
- **Control de cambios:**
  1. Calcula `contentHash` de los registros extraídos y lo compara con el último snapshot.
  2. Si no hubo cambios, registra `no_changes` y actualiza `lastCheckedAt`.
  3. Si hubo cambios y `validateRecords()` pasa:
     - `autoPublishOnSafeUpdate: true` → publica automáticamente (`ok`).
     - `autoPublishOnSafeUpdate: false` → guarda como borrador (`draft_pending`) para revisión humana en `/admin`.
- **Seguridad opcional:** si `CRON_SECRET` está definido en el entorno, el endpoint exige el header `Authorization: Bearer <CRON_SECRET>`.

---

## 2. Cómo probar una mini-app

### A. Probar extracción semanal (una sola o todas)

Con el servidor corriendo (`npm run dev` o `npm run start`):

```bash
# Ejecutar todas las mini-apps
curl -s http://localhost:3000/api/cron/kb-weekly | jq .

# Ejecutar solo una mini-app específica (por su id en KbDomainId)
curl -s "http://localhost:3000/api/cron/kb-weekly?domain=bcb_ciex" | jq .
```

### B. Probar impacto en el análisis de casos

```bash
curl -s -X POST http://localhost:3000/api/analisis/propuesta \
  -H "Content-Type: application/json" \
  -d '{
    "bankName": "Banco Nacional de Bolivia (BNB)",
    "creditType": "vivienda",
    "currency": "BOB",
    "currentInstallmentBs": 3200,
    "currentRatePct": 9.5,
    "symptom": "cuota_subio"
  }' | jq '.contributions'
```

También puedes inspeccionar snapshots, borradores y logs desde `/admin`.

### C. Validación completa antes de desplegar

```bash
npm run check
```

---

## 3. Cómo crear una 7ma base en 1 comando

Usa el generador CLI (sin dependencias externas):

```bash
node scripts/new-kb-app.mjs cooperativas "Cooperativas de Ahorro y Crédito"
```

Esto crea `src/lib/kb/apps/cooperativas.ts` implementando la interfaz `KnowledgeApp` e imprime las líneas exactas para completar el registro:

1. **Agregar el ID** al tipo `KbDomainId` en `src/lib/kb/core/types.ts`:
   ```ts
   | 'cooperativas'
   ```
2. **Registrar la mini-app** en `src/lib/kb/core/registry.ts` (pegando el `import` y el identificador en `KNOWLEDGE_APPS`):
   ```ts
   import { cooperativasApp } from '@/lib/kb/apps/cooperativas';
   // ...
   export const KNOWLEDGE_APPS: AnyKnowledgeApp[] = [
     // ...6 existentes
     cooperativasApp,
   ];
   ```
3. **Personalizar y verificar:** implementa la lógica real en `extractWeekly` y `analyzeCase` dentro de `src/lib/kb/apps/cooperativas.ts`, luego ejecuta `npm run check` y prueba con `/api/cron/kb-weekly?domain=cooperativas`.
