# Arquitectura Tecnológica Escalable: Bases de Conocimiento y Motor de Diagnóstico

**Proyecto:** Asesoría Financiera Express / Crédito Asesor (Bolivia)  
**Producto MVP:** Diagnóstico Express de Cuota + Escalamiento PRM/ASFI  
**Alcance:** Evolución desde MVP local (`Next.js` + `src/data/knowledgeBase.ts` + `.data/mvp-store.json` / `Firestore`) hacia una arquitectura de producción escalable para construir, almacenar, actualizar (scraping/ingesta + curación manual) y servir las **4 Bases de Conocimiento**:
1. **Noticias Financieras Bolivia** (`kb_news`)
2. **Regulación ASFI** (`kb_asfi_norms`)
3. **Benchmark de Bancos** (`kb_bank_benchmarks`)
4. **Métrica TRe del BCB** (`kb_tre_series`)

---

## 1. Diagnóstico del Estado Actual (MVP) y Cuellos de Botella

### 1.1 Estado Actual en el Repositorio
Según `package.json`, `INFRAESTRUCTURA_MVP.md`, `src/lib/db.ts` y `src/data/knowledgeBase.ts`, el sistema actual opera con:
- **Frontend & API:** Next.js `15.2.0` (App Router), React `19`, TypeScript `5.7`, Tailwind CSS `4`. Rutas API en `src/app/api/chat/route.ts`, `src/app/api/orders/route.ts` y `src/app/api/admin/route.ts`.
- **IA & Motor de Respuesta:** `@google/genai` (`^3.9.0`) en `src/lib/chatEngine.ts` con fallback determinístico ($0 tokens) cuando `GEMINI_API_KEY` no está configurada.
- **Persistencia Transaccional (`src/lib/db.ts`):** Patrón repositorio dual que usa **Firebase Firestore** (`src/lib/firebase.ts`) si existen credenciales `NEXT_PUBLIC_FIREBASE_*`, o un store JSON local (`.data/mvp-store.json` con fallback en memoria `globalThis.__mvpLocalStore` para entornos serverless de solo lectura). Almacena `chat_sessions`, `chat_messages`, `qr_orders` y `chat_insights`.
- **Bases de Conocimiento (Estáticas):** Viven hardcodeadas en `src/data/knowledgeBase.ts` (`FINANCIAL_NEWS_BOLIVIA`, `EXPRESS_PRODUCT.knowledge_base.asfiContext`, `BOLIVIA_BANKS`).

### 1.2 Limitaciones para Escalar las 4 Bases de Conocimiento
1. **Despliegue acoplado al contenido:** Actualizar la TRe mensual del BCB, una nueva circular ASFI o la prima de desgravamen de un banco exige editar código TypeScript y redeployar en Vercel.
2. **Sin separación de visibilidad (Paywall):** El backlog (`backlog/Backlog_Mejora_Servicio.md`) define que la métrica completa de TRe y el benchmark detallado son exclusivos del informe pagado (**Diagnóstico Express**), mientras que el simulador gratuito y chat solo muestran contexto resumido. Hoy todo reside en un mismo archivo estático.
3. **Sin control de vigencia ni versionado normativo:** No existe histórico de TRe (12–36 meses), ni archivo de noticias vencidas, ni control de versiones para detectar si una circular ASFI fue derogada o modificada.
4. **Riesgo de datos obsoletos y alucinación:** Sin fechas de última actualización (`last_verified_at`) ni validación de esquema, el motor de chat podría citar información desactualizada.

### 1.3 Principios de Diseño
- **Evolución sin reescritura:** Mantener el patrón de encapsulación de `src/lib/db.ts` creando una capa `src/lib/kb/` para que ni la UI (`FreeDiagnostic.tsx`, `ChatWidget.tsx`) ni el `chatEngine.ts` dependan de dónde viven los datos.
- **Human-in-the-Loop obligatorio:** Ningún scraper publica directo a producción en temas normativos o de tasas; toda ingesta automática pasa por estado `draft` / `pending_review` antes de `published`.
- **Paywall-by-Design:** El filtrado entre capa pública (`public`), informe pagado (`paid_express`) y uso interno del asesor (`internal_advisor`) ocurre en el servidor/API, nunca en el cliente.
- **Costo $0 / Bajo en MVP, escalable a demanda:** Aprovechar Vercel + Firestore/Storage en Fase 1 y migrar consultas complejas/vectoriales a Supabase (PostgreSQL + `pgvector`) en Fase 2.

---

## 2. Evolución del Almacenamiento de Datos (3 Fases)

```mermaid
flowchart LR
    F0["Fase 0: MVP Actual<br/>src/data/knowledgeBase.ts<br/>+ .data/mvp-store.json"] --> F1["Fase 1: Producción Inicial<br/>Firestore (colecciones KB)<br/>+ Firebase Storage (PDFs)<br/>+ Next.js Cache"]
    F1 --> F2["Fase 2: Escala & Data Flywheel<br/>Supabase PostgreSQL + pgvector<br/>+ Upstash Redis<br/>+ Blob Storage"]
```

### Fase 0: MVP Estructurado Local (Transición Inmediata — Costo $0)
Antes de conectar servicios externos adicionales, se desacopla `src/data/knowledgeBase.ts` en archivos JSON tipados y validados:
- `src/data/kb/news.json`
- `src/data/kb/asfi_norms.json`
- `src/data/kb/bank_benchmarks.json`
- `src/data/kb/tre_bcb.json`
- **Acceso:** A través de `src/lib/kb/repository.ts` con validación **Zod** al cargar. Esto permite editar o sembrar datos vía scripts locales (`scripts/seed-kb.ts`) sin tocar lógica de negocio.

### Fase 1: Producción Inicial (Vercel + Firebase Firestore + Storage — Costo $0 en Spark)
Aprovechando que el proyecto ya integra `firebase` (`^11.3.0`), las 4 bases pasan a colecciones en Firestore con control de estado y visibilidad, evitando redeployments para actualizar datos:
- **Colecciones en Firestore:**
  - `kb_news` (indexado por `status`, `category`, `published_at`)
  - `kb_asfi_norms` (indexado por `is_active`, `topic`, `symptom_tags`)
  - `kb_bank_benchmarks` (indexado por `bank_slug`, `credit_type`, `currency`)
  - `kb_tre_series` (ID determinístico `{currency}_{YYYY-MM}`, ej. `MN_2026-11`)
  - `kb_ingestion_logs` (auditoría de ejecuciones de scrapers y curación)
- **Almacenamiento de Evidencia (Firebase Storage / Vercel Blob):**
  - Guardar copia inmutable (PDF/HTML) de cada tarifario bancario, publicación mensual del BCB y circular ASFI bajo `raw-sources/{kb}/{YYYY-MM}/{hash}.pdf`. Esto respalda legalmente cada informe y permite re-procesar si cambia el parser.

### Fase 2: Escala, Analítica y Búsqueda Semántica (Supabase PostgreSQL + `pgvector` + Redis)
Cuando crezca el volumen de sesiones, el catálogo de normas ASFI (RNSF completa) o se requieran cruces analíticos complejos (ej. cruzar `chat_insights` + `bank_benchmarks` + series de 36 meses de `tre_bcb`), se migra la implementación interna de `src/lib/kb/repository.ts` y `src/lib/db.ts` a **Supabase (PostgreSQL)**:

| Tabla PostgreSQL | Propósito y Capacidad Clave en Escala |
| :--- | :--- |
| `kb_news` | `credit_types text[]`, `bank_slugs text[]`, `valid_until timestamptz`, índice GIN para filtrado instantáneo en el chat. |
| `kb_asfi_norms` | `norm_code`, `version int`, `is_active boolean`, `superseded_by uuid`, `embedding vector(768)` (`pgvector`) para RAG sin alucinaciones. |
| `kb_bank_benchmarks` | Relacional por `(bank_slug, credit_type, currency, rate_modality)`. Permite `AVG()`, `MIN()` y cálculo de delta de compra de deuda en SQL puro. |
| `kb_tre_series` | Serie temporal `(currency, period_date)` con `PRIMARY KEY`, cálculo nativo de variación acumulada (`LAG()` / window functions) entre fecha de desembolso y fecha actual. |
| `kb_ingestion_runs` | Registro de `source_url`, `content_hash`, `status`, `records_detected`, `reviewed_by`, `reviewed_at`. |

---

## 3. Pipelines de Ingestión, Scraping y Curación Manual

El sistema combina **ingesta automatizada** (para detección temprana y cero carga repetitiva) con **curación manual obligatoria** en datos sensibles (normativa y tarifarios).

```mermaid
flowchart TD
    S1["Fuentes Externas<br/>BCB · ASFI · Tarifarios Bancos · Prensa"] --> E["1. Extractores Programados<br/>Vercel Cron / GitHub Actions"]
    E --> H{"2. Hash Check<br/>¿Cambió vs último<br/>content_hash?"}
    H -- "No" --> L1["Registrar 'sin cambios'<br/>en kb_ingestion_runs"]
    H -- "Sí" --> P["3. Parser & Normalizador<br/>PDF/HTML -> JSON + Zod"]
    P --> G{"4. Sanity Check<br/>¿Dentro de rangos<br/>y reglas válidas?"}
    G -- "Anomalía" --> A["Alerta Admin + Estado 'needs_attention'"]
    G -- "OK (TRe BCB)" --> PUB["Auto-Publicar o Draft<br/>(según política KB)"]
    G -- "OK (ASFI / Bancos / News)" --> D["Estado 'draft'<br/>Cola de Curación /admin/kb"]
    D --> C["5. Curación Manual<br/>Revisión + Tags + Acción"]
    C --> PUB
    PUB --> R["6. Revalidación Caché<br/>revalidateTag('kb:*')"]
```

### Estrategia Específica por Base de Conocimiento

| Base de Conocimiento | Frecuencia | Mecanismo de Ingesta / Scraping | Política de Publicación |
| :--- | :--- | :--- | :--- |
| **4. Métrica TRe (BCB)** | **Mensual** (días 1–5 de cada mes + reintento diario hasta detectar nuevo periodo) | Script en Node/Python (GitHub Actions o Vercel Cron) consulta página/archivo oficial del BCB (`MN`, `ME`, `UFV`), extrae tabla o PDF, guarda snapshot en Blob/Storage y calcula `delta_pp` y `delta_pb` respecto al mes anterior. | **Semi-automática:** Si pasa validación de esquema Zod y el salto mensual está dentro de umbral esperado (ej. `|\Delta| <= 0.50%`), puede auto-publicarse o quedar a 1 clic; si excede umbral, bloquea y alerta al admin. |
| **3. Benchmark Bancos** | **Mensual / Trimestral** | Fetch de URLs directas a tarifarios públicos (PDF/HTML) de entidades priorizadas (Banco Unión, BNB, BMSC, Bisa, Ganadero, BancoSol, FIE). Compara `SHA-256` del PDF; solo si cambia, extrae tasas activas, desgravamen, cesantía y comisiones. | **Curación obligatoria (`draft` -> `published`):** Los tarifarios PDF varían en formato; un operador verifica los valores extraídos en `/admin/kb` antes de impactar cálculos de ahorro. |
| **1. Noticias Bolivia** | **Semanal** | Lectura de comunicados ASFI, BCB, Ministerio de Economía, Asobán y medios locales. Gemini Flash genera borrador estructurado (`title`, `summary`, `impact`, `recommended_action`, `category`, `credit_types`). | **Curación obligatoria (`draft` -> `published`):** El curador valida veracidad de la fuente y asigna `valid_until` antes de exponer en el simulador/chat. |
| **2. Regulación ASFI** | **Quincenal + Ad-hoc** | Watcher de nuevas circulares modificatorias a la RNSF y Decretos Supremos. La estructuración de artículos, plazos PRM y plantillas se realiza por curación experta. | **Versionado estricto:** Nunca se sobrescribe una norma vigente; se crea `version + 1`, se marca la anterior con `is_active: false` y `superseded_by`, garantizando que nunca se cite normativa derogada. |

### Contratos Mínimos de Datos (Esquema Unificado de Metadatos)
Todo registro en cualquiera de las 4 KBs debe incluir metadatos transversales de gobernanza:
- `id`: UUID / slug determinístico
- `status`: `'draft' | 'published' | 'archived'`
- `visibility`: `'public' | 'paid_express' | 'internal_advisor'`
- `source_url` y `source_hash`: Trazabilidad a la fuente oficial
- `effective_from` / `valid_until`: Control de vigencia temporal
- `last_verified_at` y `verified_by`: Auditoría humana

---

## 4. Capa de API, Motor de Conocimiento y Control de Acceso (Paywall)

Para evitar acoplamiento y proteger la propiedad intelectual del negocio (como exige la decisión del **2026-12-11** sobre la TRe), se introduce una capa intermedia `src/lib/kb/`:

### 4.1 Módulos del Motor (`src/lib/kb/`)
1. **`repository.ts`:** Interfaz única de lectura (`getActiveNews`, `getAsfiNormsBySymptom`, `getBankBenchmark`, `getTreSeries`, `getTreComparison`). Abstrae si el origen es JSON local, Firestore o PostgreSQL.
2. **`visibilityGuard.ts` (Paywall-by-Design):** Filtra los campos según el nivel de autorización de la solicitud:
   - **Nivel `public` (Landing, `FreeDiagnostic.tsx`, `ChatWidget.tsx` sin orden aprobada):**
     - *Noticias:* Máximo 2–3 ítems vigentes filtrados por banco/síntoma.
     - *ASFI:* Principios generales y derechos aplicables (sin plantillas completas de carta PRM).
     - *Benchmark:* Indicador cualitativo (*"tu tasa/seguro está por encima del promedio del mercado"*), **sin** exponer la tabla comparativa de bancos competidores.
     - *TRe BCB:* **Bloqueado.** Solo menciona que existe revisión de TRe en el Diagnóstico Express pagado.
   - **Nivel `paid_express` (Requiere `QROrder` con `status === 'approved'`):**
     - Desbloquea el bloque **"Métrica TRe y Auditoría de Ajuste"** (TRe actual vs. TRe fecha de desembolso, variación en puntos básicos, validación de simetría `TRe + Spread`), comparativa exacta contra top bancos del mercado, citas específicas RNSF/Ley 393 y borrador de argumento PRM.
   - **Nivel `internal_advisor` (`/admin` autenticado):**
     - Acceso total a matriz completa, historial archivado, borradores y herramientas de curación.
3. **`grounding.ts` (Anti-alucinación para `chatEngine.ts`):**
   - Antes de invocar a `@google/genai`, construye un contexto compacto con los IDs y textos exactos de `kb_asfi_norms` y `kb_news` (`status === 'published'`).
   - Instruye al modelo a citar únicamente las referencias inyectadas; si no hay respaldo en el contexto, deriva al fallback determinístico o sugiere revisión humana en el Diagnóstico Express.

### 4.2 Endpoints API Propuestos
| Endpoint | Método | Acceso / Seguridad | Propósito |
| :--- | :--- | :--- | :--- |
| `/api/kb/public` | `GET` | Público (Rate-limited) | Noticias filtradas y contexto básico para `FreeDiagnostic` y `ChatWidget`. |
| `/api/kb/express/[orderCode]` | `GET` | Token de sesión + `QROrder.status === 'approved'` | Entrega el paquete completo de datos (incluyendo serie TRe BCB y delta de benchmark) para generar el informe pagado. |
| `/api/admin/kb/[domain]` | `GET/POST/PATCH` | Middleware Auth Admin | CRUD de curación, aprobación de `draft` -> `published`, archivado de normas y vista de frescura. |
| `/api/cron/ingest/[domain]` | `POST` | Header `Authorization: Bearer ${CRON_SECRET}` | Ejecuta pipelines de scraping (TRe mensual, noticias semanales, hash-check de tarifarios). |

---

## 5. Caching, Validación de Datos y Control de Vigencia

### 5.1 Estrategia de Caché Multicapa
Dado que las 4 bases tienen **alta lectura y baja frecuencia de escritura**, el caching agresivo reduce costos de base de datos y latencia en Bolivia a `< 50ms`:
- **L1 — Next.js Server Cache (`unstable_cache` / Data Cache):**
  - Cachear consultas de lectura por dominio con etiquetas (`tags: ['kb:news', 'kb:asfi', 'kb:banks', 'kb:tre']`).
  - **Invalidación por evento (`revalidateTag`):** Cada vez que un curador aprueba un cambio en `/api/admin/kb/*` o el cron publica una nueva TRe mensual, se ejecuta `revalidateTag('kb:tre')`, refrescando el caché al instante sin esperar TTLs largos.
- **L2 — Upstash Redis (Fase 2 / Alta concurrencia):**
  - Caché distribuida para respuestas precomputadas de benchmark y serie TRe, además de **Rate Limiting** por IP/`anonymous_id` en `/api/chat` y `/api/diagnostic` para proteger cuota de Gemini y evitar scraping abusivo.
- **L3 — Fallback Estático Resiliente:**
  - Mantener un snapshot JSON mínimo compilado en el bundle (`src/data/kb/fallback.json`). Si Firestore/Supabase sufre una caída temporal, `repository.ts` sirve el fallback y registra un evento de degradación sin romper la landing.

### 5.2 Validación y SLAs de Frescura (Freshness)
1. **Validación de Esquema en Frontera (Zod):** Toda ingesta externa, edición manual en `/admin/kb` y lectura crítica pasa por esquemas Zod estrictos (ej. tasas entre `0%` y `100%`, fechas ISO válidas, `currency` en `'BOB' | 'USD' | 'UFV'`).
2. **Semáforo de Vigencia (Staleness SLA):**
   - `kb_tre_series`: Máximo **35 días** desde el último periodo publicado.
   - `kb_news`: Máximo **14 días** sin revisión; noticias con `valid_until < now()` pasan automáticamente a `archived`.
   - `kb_bank_benchmarks`: Máximo **90 días** por entidad desde `last_verified_at`.
   - `kb_asfi_norms`: Revisión cada **180 días** o inmediata ante nueva circular ASFI.
3. **Bloqueo preventivo:** Si una noticia expira, deja de mostrarse automáticamente. Si un tarifario bancario supera los 90 días sin verificación, el informe pagado muestra una etiqueta de advertencia (*"Referencia verificada al MM/AAAA"*).

---

## 6. Observabilidad, Auditoría y Alertas

### 6.1 Logging Estructurado
Estandarizar logs en formato JSON desde las rutas API y crons (exportables desde Vercel Logs hacia Axiom / BetterStack / Logtail):
```json
{
  "timestamp": "2026-12-11T18:30:00Z",
  "service": "kb-engine",
  "trace_id": "req_9f8a7b",
  "domain": "tre_bcb",
  "visibility_tier": "paid_express",
  "cache_status": "HIT",
  "kb_version": "2026-12",
  "latency_ms": 18
}
```

### 6.2 Métricas Clave a Monitorear
1. **Salud de Ingesta y Frescura:**
   - Última ejecución exitosa por cada cron (`kb_ingestion_runs`).
   - Conteo de registros vencidos (fuera de SLA) por KB y tamaño de la cola `draft` pendiente de curación.
   - Tasa de fallo de parsers (ej. si el BCB o un banco cambia el diseño de su PDF/HTML).
2. **Rendimiento del Motor y Grounding IA:**
   - Ratio de uso `Gemini API` vs `Fallback Determinístico` en `chatEngine.ts`, tokens promedio por sesión y latencia p95.
   - Tasa de cobertura de citas (porcentaje de respuestas normativas respaldadas por un `id` real de `kb_asfi_norms`).
3. **Seguridad y Paywall:**
   - Intentos fallidos o no autorizados sobre `/api/kb/express/*` o `/api/admin/kb/*`.
   - Validación de `CRON_SECRET` en pipelines automáticos.
4. **Data Flywheel (Impacto en Negocio):**
   - Correlación entre noticias/normas mostradas en sesión (`chat_messages`) y conversión a orden QR pagada (`qr_orders.status === 'approved'`), cruzado con `chat_insights.main_objection`.

### 6.3 Alertas Accionables
Notificación automática vía Webhook (Telegram / Slack / WhatsApp Admin) ante:
- **Fallo de scraper crítico:** Ej. día 6 del mes sin haber detectado la nueva TRe del BCB.
- **Anomalía de datos:** Variación atípica en TRe o tasa bancaria fuera de rango esperado.
- **Cambio de tarifario detectado:** Cuando el `SHA-256` de un PDF bancario cambia y requiere curación en `/admin/kb`.
- **Brecha de SLA:** Cualquier KB entra en estado rojo de frescura.

---

## 7. Roadmap de Implementación Incremental

| Fase | Prioridad | Entregables Técnicos Concretos |
| :--- | :---: | :--- |
| **Etapa 1: Desacoplamiento y Paywall** | **P0** | Crear `src/lib/kb/schemas.ts` (Zod), `src/lib/kb/repository.ts` y `visibilityGuard.ts`. Migrar `src/data/knowledgeBase.ts` a JSONs estructurados por KB. Cargar serie histórica inicial de 12–36 meses de TRe BCB. |
| **Etapa 2: Persistencia Dinámica y Curación** | **P0 / P1** | Conectar `repository.ts` a colecciones Firestore (`kb_*`) + caché `unstable_cache` con `revalidateTag`. Añadir pestaña `/admin/kb` para curar noticias, aprobar cambios de benchmark y ver semáforo de vigencia. |
| **Etapa 3: Automatización de Ingesta** | **P1** | Implementar `/api/cron/ingest/tre` (mensual BCB), `/api/cron/ingest/news` (semanal) y watcher de hash para PDFs de tarifarios bancarios con alertas Webhook. |
| **Etapa 4: Escala SQL + RAG Normativo** | **P2** | Migrar `db.ts` y `kb/repository.ts` a **Supabase (PostgreSQL + `pgvector`)** + Upstash Redis para rate-limiting, búsquedas vectoriales sobre la RNSF completa de ASFI y analítica SQL del Data Flywheel. |
