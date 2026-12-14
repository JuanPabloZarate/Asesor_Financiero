# Diseño de Feedback al Cliente, Entregables y Ciclo Cerrado de Mejora

> **Propósito:** Definir qué feedback contextual inmediato se entrega gratis en el simulador/chat, qué se reserva para el **Diagnóstico Express** pagado, cómo se estructuran los entregables (WhatsApp, PDF y Panel Admin) y cómo capturar resultados reales post-diagnóstico (PRM, ASFI, respuesta bancaria) para calibrar el motor de cálculo y la base de conocimiento con el tiempo.

> [!NOTE]
> **Alineación de precio (Código vs. Backlog):** `backlog/Backlog_Mejora_Servicio.md` y el diseño objetivo definen el **Diagnóstico Express de Cuota** en **Bs. 35**, mientras que el código actual del MVP (`EXPRESS_PRODUCT` en `src/data/knowledgeBase.ts`, `src/lib/diagnostic.ts`, `src/lib/chatEngine.ts` y `src/components/FreeDiagnostic.tsx`) muestra **Bs. 45** (antes Bs. 90) y upsell de **Bs. 250** (215 Bs. neto). Este diseño toma **Bs. 35** como tarifa objetivo del producto pagado y parametriza el monto desde `Product.price_bs` para evitar textos fijos desincronizados.

---

## 1. Frontera de Valor: Feedback Gratuito vs. Diagnóstico Express (Bs. 35)

El principio rector es **dar claridad y urgencia inmediata gratis sin regalar la auditoría técnica ni el respaldo numérico individualizado** (decisión cerrada en `backlog/Backlog_Mejora_Servicio.md`, Módulo 4).

### 1.1 Matriz Comparativa (Gratis vs. Pagado)

| Dimensión | Capa Gratuita (`FreeDiagnostic.tsx` + `chatEngine.ts`) | Capa Pagada: Diagnóstico Express (Bs. 35) |
| :--- | :--- | :--- |
| **Entrada requerida** | Mínima: cuota actual aprox. (`currentInstallmentBs`) y aumento (`increaseAmountBs` o `increasePercent`). | Completa (`QROrder`): nombre, WhatsApp, `bank_name`, `case_description` y adjunto del plan de pagos (`payment_plan_file_data`) / boletas iniciales. |
| **Estimación de ahorro** | Rango orientativo (`estimatedMonthlySavingsMinBs` – `estimatedMonthlySavingsMaxBs`, `estimatedAnnualSavingsMaxBs`) y nueva cuota proyectada. | Cifra exacta en Bs./mes y Bs./año auditada línea por línea sobre capital, interés, TRe y seguros del cliente. |
| **Viabilidad** | Semáforo general (`alta` / `media` / `baja`) + `viabilityLabel`. | Dictamen técnico por causal: `reclamable_prm_asfi`, `reprogramable`, `optimizable_seguro` o `conforme` (activa garantía de devolución 100%). |
| **Métrica TRe (BCB)** | Solo mención conceptual en `likelyCauses` ("si excede la TRe oficial o no fue notificada, es observable"). **No se muestran series ni tasas.** | **Bloque exclusivo "Métrica TRe y Auditoría de Ajuste"**: TRe oficial BCB (MN/ME/UFV) en fecha de desembolso/última revisión vs. TRe actual, delta en `pb`/pp, regla `TRe + Spread`, simetría y notificación previa. |
| **Seguros (Desgravamen / Cesantía)** | Mención general de posible recálculo de prima o comisiones sin desglose. | **PLUS Verificación de Seguro**: tasa aplicada vs. benchmark del mercado, base de cálculo (saldo insoluto vs. monto original), cobertura real y opción de endoso. |
| **Benchmark entre bancos** | No se muestra comparativa entre entidades. | Posición del cliente frente al promedio/mínimo del mercado (tasa + desgravamen) y evaluación de **compra de deuda / subrogación**. |
| **Noticias y Normativa ASFI** | Banner ASFI general (ej. DS 5776 / Ley 393) + hasta 2–3 tarjetas de `FINANCIAL_NEWS_BOLIVIA` filtradas por síntoma/banco. | Cita exacta de artículos/libros de la **RNSF** y **Ley N° 393**, plazos oficiales de PRM y bloque "Contexto normativo y noticias recientes" listo para respaldar reclamo. |
| **Entregable accionable** | Invitación conversacional (Regla A-R-P, <= 45 palabras en `chatEngine.ts`) hacia Nodo 4 (QR). | Ruta paso a paso (PRM/ASFI o reprogramación) + **guion/nota modelo lista para presentar en el banco**. |

### 1.2 Feedback Inmediato y Contextual en el Simulador y Chat

1. **En `FreeDiagnostic.tsx` (Post-cálculo en <2 segundos):**
   - **Aviso normativo contextual:** Mostrar el banner ASFI pertinente al síntoma (alza unilateral, diferimiento o TRe) en lugar de un texto único estático.
   - **Causas probables priorizadas (`likelyCauses`):** Ordenar las 3 causas según las señales ingresadas (`hasInsuranceIncrease`, `currency === 'USD'`, magnitud de `increasePercent` y `creditType`).
   - **Micro-bloque de noticias relevantes (`FINANCIAL_NEWS_BOLIVIA`):** Renderizar 1–2 noticias vigentes vinculadas al problema detectado con su `impact` práctico (hoy `diagnostic.ts` devuelve `financialNews`, pero `FreeDiagnostic.tsx` aún no las muestra en pantalla).
   - **Cierre visual de valor:** Comparativa "Cuota actual vs. Cuota estimada" + ahorro anual máximo + CTA directo al flujo Express.

2. **En `chatEngine.ts` (Nodos 1 al 4):**
   - **Anclaje al diagnóstico (`buildDiagnosticHookPrefix`):** Mantener el uso de `session.diagnostic_context.estimatedMonthlySavingsMaxBs` desde el primer turno.
   - **Regla A-R-P estricta (<= 45 palabras, 2–3 `ChatOption`):** Aceptar la duda, responder con un dato verificable de `asfiContext` o `commonObjections`, y cerrar con una acción hacia el Nodo 4 (`fast_track_buy`).
   - **Caché de $0 tokens (`CACHED_QUICK_REPLIES`):** Cubrir objeciones frecuentes (`desconfianza_qr`, `precio`, `tiempo_respuesta`, `banco_no_hace_caso`) sin exponer el análisis técnico reservado al informe pagado.
   - **Rescate WhatsApp (Nodo 6):** Si el usuario duda o abandona (`isWhatsAppRescueIntent`), capturar teléfono y síntoma principal sin fricción para seguimiento manual o re-enganche.

---

## 2. Estructura de Entregables (Canónico, WhatsApp, PDF y Admin)

Para evitar discrepancias entre lo que redacta el analista, lo que recibe el cliente por WhatsApp y lo que descarga en PDF, todo informe emitido desde `QROrder` debe nacer de un único objeto estructurado (`DiagnosticDeliverable`).

### 2.1 Esquema Canónico del Entregable (`DiagnosticDeliverable`)

```ts
export type RateModality =
  | 'fija'
  | 'variable_tre_spread'
  | 'mixta_fija_luego_variable'
  | 'desconocida';

export type ActionRouteType =
  | 'reclamo_prm_asfi'
  | 'reprogramacion'
  | 'compra_deuda_subrogacion'
  | 'endoso_seguro'
  | 'verificacion_preventiva';

// Alineado con RuleEngineOutput.treAudit en docs/REGLAS_POR_CREDITO_Y_TRE.md
export interface TReAuditBlock {
  seriesUsed: 'TRe_MN' | 'TRe_ME' | 'TRe_UFV';
  rateModality: RateModality;
  disbursementOrLastReviewDate: string; // YYYY-MM
  treAtDisbursementPct: number | null;
  treAtLastReviewPct: number | null;
  treCurrentPct: number;
  deltaTReBp: number; // puntos básicos (1% = 100 pb)
  contractedSpreadPct?: number;
  expectedRatePct: number | null; // TRe vigente + Spread contractual
  observedRatePct: number | null;
  rateDiscrepancyPct: number | null; // observed - expected (> 0 indica sobrecobro)
  symmetryStatus: 'cumple' | 'asimetrico_en_contra' | 'no_aplica_tasa_fija' | 'no_verificable';
  notificationCompliance: 'cumple' | 'incumple_sin_aviso' | 'no_verificable';
  verdict: 'conforme' | 'observable' | 'reclamable';
  auditConclusion: string;
}

export interface DiagnosticDeliverable {
  orderCode: string; // ORD-XXXX
  sessionId: string;
  generatedAt: string;
  client: {
    name: string;
    phone: string;
    bankName: string;
    creditType: string;
    currentInstallmentBs: number;
  };
  executiveSummary: {
    overallVerdict: 'reclamable_prm_asfi' | 'reprogramable' | 'optimizable_seguro' | 'conforme';
    guaranteeRefundTriggered: boolean;
    detectedOverchargeBsMonth: number;
    projectedMonthlySavingsMinBs: number;
    projectedMonthlySavingsMaxBs: number;
    projectedAnnualSavingsBs: number;
  };
  treAudit: TReAuditBlock;
  insuranceCheck: {
    hasDesgravamen: boolean;
    hasCesantia: boolean;
    appliedRateDescription: string;
    marketBenchmarkDescription: string;
    coverageSummary: string; // PLUS: Verificamos la cobertura de tu seguro
    recommendation: string;
  };
  bankBenchmark: {
    marketPosition: 'sobre_promedio' | 'en_promedio' | 'competitivo';
    subrogationViable: boolean;
    notes: string;
  };
  normativeAndNewsBackup: Array<{
    reference: string; // Ej. RNSF / Ley 393 / DS 5776 / Comunicado BCB
    summary: string;
  }>;
  actionPlan: {
    recommendedRoute: ActionRouteType;
    steps: string[];
    prmDraftNote?: string; // Nota modelo lista para copiar/presentar
    officialDeadlines: string; // Plazos PRM y escalamiento ASFI
  };
  upsellOffer?: {
    eligible: boolean;
    netPriceBs: number; // Ej. 250 - 35 = 215 Bs. neto
    reason: string;
  };
}
```

### 2.2 Formato WhatsApp (Canal Principal — Entrega <24h)

Diseñado para lectura rápida en móvil (máx. ~250–320 palabras en mensaje principal + PDF adjunto):

```markdown
Hola *{client.name}* 👋, aquí está tu *Diagnóstico Express de Cuota* (Código: *{orderCode}*).

📊 *RESUMEN EJECUTIVO — {client.bankName}*
• Cuota actual analizada: *Bs. {currentInstallmentBs}/mes*
• Dictamen: *{overallVerdictLabel}*
• Ahorro potencial estimado: *Bs. {projectedMonthlySavingsMinBs} a Bs. {projectedMonthlySavingsMaxBs}/mes* (hasta *Bs. {projectedAnnualSavingsBs}/año*)

📈 *AUDITORÍA TRe (BCB) Y TASA*
• Modalidad detectada: {treAudit.rateModality} ({treAudit.seriesUsed})
• TRe de referencia ({treAudit.disbursementOrLastReviewDate}): *{treAtReferencePct}%* → TRe actual: *{treAudit.treCurrentPct}%* ({treAudit.deltaTReBp} pb)
• Resultado: *{treAudit.verdict}* — {treAudit.auditConclusion}

🛡️ *PLUS: VERIFICACIÓN DE TU SEGURO*
• {insuranceCheck.coverageSummary}
• {insuranceCheck.recommendation}

🧭 *TU RUTA RECOMENDADA ({recommendedRouteLabel})*
1. {steps[0]}
2. {steps[1]}
3. {steps[2]}
⏱️ *Plazos oficiales:* {officialDeadlines}

📎 *Adjunto:* Tu informe completo en *PDF* con el detalle numérico, respaldo normativo ASFI/BCB y la *nota modelo lista para presentar en Punto de Reclamo (PRM)*.

{Si upsellOffer.eligible:}
💡 Si prefieres que redactemos la carta formal PRM/ASFI y hagamos seguimiento 1 a 1 hasta la respuesta del banco, puedes activar la *Asesoría Completa* descontando tus Bs. 35 (solo *Bs. {upsellOffer.netPriceBs} neto*). ¿Te gustaría revisarlo?
```

### 2.3 Formato PDF (Respaldo Formal para el Cliente y Banco/PRM)

Estructura fija de 1 a 2 páginas, limpia y auditable:

1. **Encabezado:** Marca (*Crédito Asesor*), código `ORD-XXXX`, fecha de emisión, entidad financiera, tipo de crédito y cuota analizada.
2. **Bloque 1 — Resumen Ejecutivo y Ahorro:** Cuota actual vs. cuota objetivo, ahorro mensual/anual en Bs. y estado de garantía (si `conforme`, indicación explícita de devolución 100%).
3. **Bloque 2 — Métrica TRe (BCB) y Auditoría de Ajuste:** Tabla comparativa (fecha referencia vs. mes actual, TRe BCB oficial, variación en `pb`, spread contractual, tasa esperada vs. tasa aplicada, verificación de notificación previa y veredicto).
4. **Bloque 3 — PLUS Cobertura de Seguro y Benchmark de Mercado:** Qué cubre exactamente su desgravamen/cesantía, costo vs. promedio/mínimo de bancos en Bolivia y si conviene endoso o compra de deuda.
5. **Bloque 4 — Contexto Normativo y Noticias Recientes:** Citas trazables de RNSF, Ley N° 393, DS vigentes y comunicados BCB/ASFI aplicables al caso.
6. **Bloque 5 — Plan de Acción + Nota Modelo PRM:** Pasos numerados, documentos a adjuntar, plazos legales de respuesta PRM/ASFI y recuadro copiable con la nota modelo para el Punto de Reclamo.
7. **Pie de página:** Aviso de alcance técnico (basado en la documentación provista y publicaciones oficiales BCB/ASFI) y contacto de soporte/upsell.

### 2.4 Formato en Panel Admin (`src/app/admin/page.tsx`)

Extender la vista de órdenes (`QROrder` en `src/app/admin/page.tsx` y `src/app/api/admin/route.ts`) con un **Workspace de Diagnóstico por Orden**:

- **Columna Izquierda (Contexto del Caso):** Datos del cliente, `diagnostic_context` del simulador gratuito, transcripción breve del chat (`ChatMessage`), `bank_name`, `case_description` y visor/descarga de `payment_plan_file_data`.
- **Columna Central (Constructor Estructurado):** Formulario guiado que mapea directamente a `DiagnosticDeliverable`:
  - Selector de `treAtDisbursementPct` / `treAtLastReviewPct` y `treCurrentPct` (autocompletado desde la base TRe BCB por fecha y serie `TRe_MN` / `TRe_ME` / `TRe_UFV`).
  - Checklist de seguro (`hasDesgravamen`, `hasCesantia`, comparación con benchmark del banco).
  - Selector de veredicto (`reclamable_prm_asfi`, `reprogramable`, `optimizable_seguro`, `conforme` con alerta automática de reembolso).
  - Inserción rápida de fichas normativas ASFI y plantilla PRM según el síntoma.
- **Columna Derecha (Acciones de Salida y Estado):**
  - Botón **"Copiar Mensaje WhatsApp"** (renderiza la plantilla 2.2 con los datos del formulario).
  - Botón **"Generar / Descargar PDF"** (renderiza la plantilla 2.3).
  - Botón **"Marcar como Entregado"** (registra `delivered_at` y programa automáticamente el ciclo de seguimiento post-diagnóstico).

---

## 3. Sistema de Feedback de Ciclo Cerrado (Post-Diagnóstico → Mejora Continua)

Actualmente `analyzeSessionInsight` en `src/lib/chatEngine.ts` solo etiqueta la conversación **previa al pago** (`intent_detected`, `main_objection`, `pain_point_quote`, `sentiment`). Para mejorar la precisión del simulador, las reglas por crédito y los argumentos PRM/ASFI, se requiere cerrar el ciclo **después de entregar el informe**.

### 3.1 Esquema de Datos de Resultados (`DiagnosticOutcome`)

```ts
export type OutcomeStage = 'd1_clarity' | 'd10_bank_action' | 'd30_final_resolution';

export interface DiagnosticOutcome {
  id: string;
  order_code: string;
  session_id: string;
  bank_name: string;
  credit_type: string;
  predicted_viability: 'alta' | 'media' | 'baja';
  predicted_savings_min_bs: number;
  predicted_savings_max_bs: number;

  // D+1: Recepción y claridad
  clarity_score?: 1 | 2 | 3 | 4 | 5;
  intended_action?: 'presentar_prm' | 'pedir_reprogramacion' | 'compra_deuda' | 'solo_informativo';

  // D+10 / D+15: Gestión ante el banco
  prm_submitted?: boolean;
  prm_tracking_code_received?: boolean;
  bank_initial_response?: 'acepto_ajuste' | 'ofrecio_reprogramacion' | 'rechazo_sin_sustento' | 'sin_respuesta_en_plazo' | 'no_gestionado';
  escalated_to_asfi?: boolean;

  // D+30 / D+45: Resultado real
  final_resolution?:
    | 'cuota_reducida'
    | 'devolucion_cobros'
    | 'reprogramacion_aprobada'
    | 'subrogacion_completada'
    | 'rechazado_asfi'
    | 'cliente_no_continuo'
    | 'garantia_devuelta';
  actual_monthly_savings_bs?: number;
  actual_refund_received_bs?: number;
  asfi_resolution_days?: number;
  nps_score?: number; // 0-10
  testimonial_authorized?: boolean;
  failure_or_friction_note?: string;
  updated_at: string;
}
```

### 3.2 Cadencia Ligera de Seguimiento (WhatsApp / Micro-encuesta)

1. **D+1 (24 horas post-entrega):**
   - *Objetivo:* Validar comprensión del informe y detectar si el cliente necesita ayuda adicional (upsell natural).
   - *Pregunta única:* "¿Pudiste revisar tu Diagnóstico Express? Del 1 al 5, ¿qué tan claro te resultó y cuál será tu siguiente paso? (1. Presentar PRM / 2. Pedir reprogramación / 3. Quiero ayuda con la Asesoría Completa)".
2. **D+10 a D+15 (Ventana de respuesta PRM bancaria):**
   - *Objetivo:* Registrar si ingresó el reclamo o solicitó reprogramación y cómo reaccionó el banco.
   - *Preguntas:* "¿Presentaste la nota en el Punto de Reclamo (PRM) o pediste reprogramación? ¿Qué te respondió el banco hasta hoy?". Si el banco rechazó o no respondió en plazo, activar recordatorio de escalamiento a ASFI.
3. **D+30 a D+45 (Cierre de resultado y ahorro real):**
   - *Objetivo:* Capturar la métrica de impacto real (`actual_monthly_savings_bs` o `actual_refund_received_bs`) y autorización de caso de éxito anonimizado.

### 3.3 Cómo Retroalimenta el Sistema para Mejorar Precisión

| Dato capturado en `DiagnosticOutcome` | Módulo que mejora | Mecanismo concreto de calibración |
| :--- | :--- | :--- |
| `actual_monthly_savings_bs` vs. `predicted_savings_min_bs` / `max_bs` | `calculateFreeDiagnostic` (`src/lib/diagnostic.ts`) | Comparar error porcentual por `bankName`, `creditType` y causal (`TRe` vs. `seguro` vs. `diferimiento`). Ajustar multiplicadores de recuperación (`0.45–0.85` en viabilidad alta, `0.35–0.70` en media) para que el simulador gratuito sea cada vez más preciso. |
| `final_resolution === 'garantia_devuelta'` | Reglas de pre-calificación y `FreeDiagnostic.tsx` | Identificar qué perfiles de entrada generan falsos positivos en `viability === 'alta'` y agregar preguntas/filtros tempranos antes del pago. |
| `bank_initial_response` y `escalated_to_asfi` por `bank_name` | Base de Benchmark de Bancos y Reglas por Crédito | Construir un indicador interno de **"Fricción Bancaria"** (qué bancos corrigen rápido en PRM vs. cuáles obligan a escalar a ASFI o aceptan reprogramación sin trabas). |
| Argumento PRM usado vs. `final_resolution` | Base Normativa ASFI (`asfiContext` y plantillas PRM) | Medir tasa de éxito por causal y cita normativa; promover en el constructor Admin las plantillas con mayor tasa de aprobación y retirar argumentos débiles. |
| `failure_or_friction_note` y objeciones post-entrega | `chatEngine.ts` y `analyzeSessionInsight` | Detectar nuevas trabas de los bancos o dudas recurrentes de los clientes para actualizar `CACHED_QUICK_REPLIES`, `commonObjections` y el prompt de `callGeminiRouter`. |

### 3.4 Métricas Clave en el Panel Admin (KPIs del Ciclo Cerrado)

- **Precisión del Simulador:** Desviación media entre ahorro prometido en capa gratuita y ahorro real logrado (`actual_monthly_savings_bs`).
- **Tasa de Garantía Activada:** `%` de diagnósticos dictaminados como `conforme` con devolución de Bs. 35 (meta operativa: mantenerla baja mediante mejor calificación previa).
- **Tasa de Éxito por Ruta:** `%` de casos resueltos favorablemente en PRM vs. reprogramación vs. escalamiento ASFI, segmentado por banco.
- **Conversión Post-Diagnóstico:** `%` de clientes que pasan del Diagnóstico Express (Bs. 35) a Asesoría Completa (Bs. 215 neto) tras recibir el entregable.
