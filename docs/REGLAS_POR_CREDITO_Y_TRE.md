# Motor de Decisión y Reglas por Tipo de Crédito, TRe, Regulación ASFI y Benchmark

> **Propósito:** Definir la arquitectura lógica, esquemas de entrada/salida y matrices de decisión del motor de reglas de **Crédito Asesor** para Bolivia. Este documento evoluciona el motor gratuito actual ([`calculateFreeDiagnostic`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/lib/diagnostic.ts#L25-L116)) y los tipos base ([`src/types/index.ts`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/types/index.ts)) para integrar las 4 bases de conocimiento definidas en [`backlog/Backlog_Mejora_Servicio.md`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/backlog/Backlog_Mejora_Servicio.md): **TRe (BCB)**, **Regulación ASFI (RNSF / Ley 393)**, **Benchmark de Bancos** y **Noticias Financieras de Bolivia**.

---

## 1. Visión General y Niveles de Ejecución del Motor

El motor opera en dos niveles de profundidad sobre una misma arquitectura de reglas, respetando la regla de negocio cerrada en [`Backlog_Mejora_Servicio.md`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/backlog/Backlog_Mejora_Servicio.md#L125): **la métrica histórica de TRe y la auditoría detallada no se exponen gratis en la web; quedan reservadas para el Diagnóstico Express pagado**.

> [!NOTE]
> **Nota de consistencia de precio:** [`knowledgeBase.ts`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/data/knowledgeBase.ts#L39) registra actualmente `price_bs: 45` para el MVP, mientras que [`Backlog_Mejora_Servicio.md`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/backlog/Backlog_Mejora_Servicio.md#L10) establece **Bs. 35** como precio objetivo del Diagnóstico Express (y Bs. 250 para la Asesoría Completa). El motor es agnóstico al precio y parametriza la visibilidad por `tier` (`free_preview` vs. `express_paid`).

| Nivel (`tier`) | Canal / Producto | Entradas mínimas | Qué ejecuta el motor | Qué oculta / reserva |
| :--- | :--- | :--- | :--- | :--- |
| **`free_preview`** | Simulador Web y Chat (`calculateFreeDiagnostic`) | Cuota actual (Bs.), aumento percibido (Bs. o %), tipo de crédito (opcional), moneda, banco (opcional) | Heurística de viabilidad (`alta`/`media`/`baja`), rango estimado de ahorro mensual/anual, causas generales, hasta 3 noticias relevantes filtradas | Serie histórica TRe BCB, cálculo exacto `TRe + Spread`, artículos exactos de RNSF, comparativa numérica vs. otros bancos |
| **`express_paid`** | Diagnóstico Express (Bs. 35) | Todo lo anterior + plan de pagos, fecha de desembolso, modalidad de tasa, desglose de seguros/comisiones y síntomas | Auditoría completa TRe (MN/ME/UFV), validación de simetría y notificación previa, cruce con techos Ley 393 / RNSF, benchmark de tasas y seguros, ruta priorizada (PRM/ASFI, Reprogramación o Compra de Deuda) | Redacción de carta formal personalizada y seguimiento 1 a 1 (reservado a Asesoría Completa Bs. 250) |

---

## 2. Esquemas Concretos de Entrada y Salida

### 2.1. Esquema de Entrada (`RuleEngineInput`)

Extiende [`DiagnosticInput`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/types/index.ts#L26-L34) para soportar los 6 tipos de crédito, las 3 monedas/unidades del BCB, la modalidad de tasa y los síntomas específicos del prestatario.

```typescript
export type CreditTypeExtended =
  | 'vivienda'
  | 'vivienda_interes_social'
  | 'consumo'
  | 'pyme'
  | 'microcredito'
  | 'vehiculo'
  | 'otro';

export type CurrencyExtended = 'BOB' | 'USD' | 'UFV';

export type RateModality =
  | 'fija'
  | 'variable_tre_spread'
  | 'mixta_fija_luego_variable'
  | 'desconocida';

export type ReviewFrequency = 'mensual' | 'trimestral' | 'semestral' | 'anual';

export type ClientSymptom =
  | 'cuota_subio_sin_aviso'
  | 'fin_periodo_tasa_fija'
  | 'aumento_seguro_desgravamen'
  | 'cobro_cesantia_o_comision'
  | 'post_diferimiento_subio_cuota'
  | 'trabas_reprogramacion'
  | 'banco_no_responde_prm'
  | 'tasa_alta_vs_mercado'
  | 'impacto_tipo_cambio_usd_ufv';

export interface RuleEngineInput {
  tier: 'free_preview' | 'express_paid';

  // Perfil básico (disponible desde free_preview)
  creditType: CreditTypeExtended;
  currency: CurrencyExtended;
  bankName?: string;
  currentInstallmentBs: number;
  previousInstallmentBs?: number;
  increaseAmountBs?: number;
  increasePercent?: number;
  hasInsuranceIncrease?: boolean;

  // Perfil contractual y técnico (requerido/enriquecido en express_paid)
  rateModality?: RateModality;
  disbursementDate?: string;          // ISO YYYY-MM-DD
  lastRateReviewDate?: string;        // ISO YYYY-MM-DD
  treReviewFrequency?: ReviewFrequency;
  contractedFixedRatePct?: number;    // Ej. 6.5 (%)
  contractedSpreadPct?: number;       // Ej. 4.2 (%)
  currentEffectiveRatePct?: number;   // Tasa actual cobrada en boleta (%)
  remainingTermMonths?: number;
  outstandingBalanceBs?: number;

  // Seguros, comisiones y eventos
  desgravamenRatePerMil?: number;     // Ej. 0.65 por mil mensual
  desgravamenAmountBs?: number;
  cesantiaAmountBs?: number;
  todoRiesgoAmountBs?: number;
  adminFeesBs?: number;
  hadDeferral?: boolean;              // Ley 1670 / DS 5503-5630
  priorNoticeReceived?: boolean;      // ¿El banco notificó el ajuste antes de aplicarlo?
  isProductiveSector?: boolean;       // Relevante para PyME / Microcrédito (techos Ley 393)
  housingValueUfv?: number;           // Relevante para Vivienda de Interés Social

  // Síntomas declarados por el cliente
  symptoms: ClientSymptom[];
}
```

### 2.2. Esquema de Salida (`RuleEngineOutput`)

Extiende [`DiagnosticResult`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/types/index.ts#L43-L54) separando claramente la vista pública (`free_preview`) de los bloques técnicos (`express_paid`).

```typescript
export type ActionRouteType =
  | 'reclamo_prm_asfi'
  | 'reprogramacion'
  | 'compra_deuda_subrogacion'
  | 'endoso_seguro'
  | 'verificacion_preventiva';

export interface TReAuditBlock {
  seriesUsed: 'TRe_MN' | 'TRe_ME' | 'TRe_UFV';
  treAtDisbursementPct: number | null;
  treAtLastReviewPct: number | null;
  treCurrentPct: number;
  deltaTReBp: number;                 // Variación en puntos básicos (1% = 100 pb)
  expectedRatePct: number | null;     // TRe vigente + Spread contractual
  observedRatePct: number | null;
  rateDiscrepancyPct: number | null;  // observed - expected (> 0 indica sobrecobro)
  symmetryStatus: 'cumple' | 'asimetrico_en_contra' | 'no_aplica_tasa_fija' | 'no_verificable';
  notificationCompliance: 'cumple' | 'incumple_sin_aviso' | 'no_verificable';
  auditConclusion: string;
}

export interface AsfiNormEvaluation {
  applicableNorms: Array<{
    code: string;                     // Ej. "RNSF Libro 2 / Art. X", "Ley 393 Art. 59", "DS 5776"
    topic: 'tasas_tre' | 'seguros' | 'comisiones' | 'reprogramacion_diferimiento' | 'prm_defensoria';
    summary: string;
    appliesToClaim: boolean;
  }>;
  claimableGrounds: string[];
  prmResponseDeadlineDays: number;    // Plazo oficial de respuesta PRM en días hábiles
  escalateToAsfiEligible: boolean;
}

export interface BankBenchmarkComparison {
  clientBank: string;
  ratePosition: 'bajo_mercado' | 'en_promedio' | 'sobre_mercado' | 'sobre_techo_legal';
  marketMinRatePct?: number;
  marketAvgRatePct?: number;
  desgravamenMarketMinPerMil?: number;
  estimatedInsuranceOverchargeBs?: number;
  debtPurchaseViable: boolean;
  debtPurchaseReason: string;
}

export interface RecommendedRoute {
  priority: 1 | 2 | 3;
  route: ActionRouteType;
  title: string;
  rationale: string;
  estimatedMonthlyImpactBs: { min: number; max: number };
  requiredDocuments: string[];
  prmTemplateId?: string;
}

export interface RuleEngineOutput {
  tier: 'free_preview' | 'express_paid';
  viability: 'alta' | 'media' | 'baja';
  viabilityScore: number;             // 0 a 100
  viabilityLabel: string;

  savingsEstimate: {
    monthlyMinBs: number;
    monthlyMaxBs: number;
    annualMaxBs: number;
    breakdown?: {                     // Solo en express_paid
      fromRateOrTReBs: number;
      fromInsuranceBs: number;
      fromReprogrammingBs: number;
    };
  };

  likelyCauses: string[];
  recommendedActionSummary: string;
  hookSummary: string;
  recommendedProductSlug: string;

  // Noticias filtradas por tipo de crédito, banco y síntomas
  matchedNews: Array<{
    title: string;
    summary: string;
    impact: string;
    dateLabel: string;
    relevanceReason: string;
  }>;

  // Bloques exclusivos de express_paid (undefined en free_preview)
  treAudit?: TReAuditBlock;
  asfiEvaluation?: AsfiNormEvaluation;
  benchmarkComparison?: BankBenchmarkComparison;
  recommendedRoutes?: RecommendedRoute[];
}
```

---

## 3. Reglas de Aplicación de la TRe (MN / ME / UFV), Modalidad de Tasa y Moneda

La **Tasa de Referencia (TRe)** publicada mensualmente por el Banco Central de Bolivia (BCB) refleja el costo promedio ponderado de los depósitos del sistema financiero. Su aplicación está sujeta a reglas estrictas según moneda y modalidad contractual.

### 3.1. Selección de Serie TRe por Moneda (`CurrencyExtended`)

| Moneda del Crédito | Serie TRe Oficial BCB | Regla Adicional de Indexación / Riesgo |
| :--- | :--- | :--- |
| **`BOB` (Moneda Nacional)** | `TRe_MN` | Sin riesgo cambiario ni indexación. Toda variación de cuota en tasa fija es anomalía de seguros/comisiones; en tasa variable responde únicamente a `TRe_MN`, plazo o seguros. |
| **`USD` (Moneda Extranjera)** | `TRe_ME` | Se audita `TRe_ME + Spread`. Adicionalmente, el motor separa el **impacto de conversión/comisiones en USD** cuando el cliente paga en Bs. y reporta `impacto_tipo_cambio_usd_ufv`. |
| **`UFV` (Unidad de Fomento a la Vivienda)** | `TRe_UFV` | La cuota en Bs. varía por **doble vía**: (1) variación de la cotización oficial de la UFV (indexación legal si fue pactada), y (2) variación de `TRe_UFV`. El motor debe aislar ambos efectos para no generar falsos reclamos sobre la indexación UFV y enfocar el reclamo en tasa/seguros si hubiera exceso. |

### 3.2. Matriz de Reglas por Modalidad de Tasa (`RateModality`)

| Modalidad | Fórmula Contractual | Reglas de Auditoría del Motor | Condición de Alerta / Reclamo PRM-ASFI |
| :--- | :--- | :--- | :--- |
| **`fija`** | $i = i_{\text{fija}}$ (constante) | 1. La tasa activa **no puede modificarse** unilateralmente durante el plazo pactado.<br>2. Si la cuota subió, verificar **seguros**, **comisiones**, **mora** o **indexación UFV**. | **Alerta Roja:** `currentEffectiveRatePct > contractedFixedRatePct` o alza tras nuevo DS/techo (prohibido por Ley 393 / DS 5776). |
| **`variable_tre_spread`** | $i_t = \text{TRe}_{t,\text{moneda}} + \text{Spread}_{\text{fijo}}$ | 1. **Frecuencia:** Validar que el ajuste ocurrió solo en la fecha de corte (`mensual`, `trimestral`, `semestral`, `anual`).<br>2. **Cálculo:** $\Delta i_{\text{esperado}} = \text{TRe}_{t_1} - \text{TRe}_{t_0}$.<br>3. **Simetría:** Si $\Delta \text{TRe} < 0$, el banco debe reducir la tasa.<br>4. **Inmutabilidad:** $\text{Spread}$ no puede subir.<br>5. **Notificación (RNSF):** Debe existir aviso previo verificable. | **Alerta Roja:** `rateDiscrepancyPct > 0.05%`, `symmetryStatus === 'asimetrico_en_contra'`, ajuste fuera de fecha contractual, o `priorNoticeReceived === false`. |
| **`mixta_fija_luego_variable`** | $i = i_{\text{fija}}$ ($t \le T_{\text{fijo}}$)<br>$i_t = \text{TRe}_t + \text{Spread}$ ($t > T_{\text{fijo}}$) | 1. Identificar si el cliente acaba de cruzar $T_{\text{fijo}}$ (`fin_periodo_tasa_fija`).<br>2. Recalcular la nueva tasa esperada usando la **TRe oficial del mes de transición** + Spread pactado en contrato original. | **Alerta Roja / Media:** Si el salto supera `TRe_actual + Spread`, o si el banco no informó el cambio con anticipación. Si el cálculo es correcto pero la cuota es impagable, activar ruta **`reprogramacion`** o **`compra_deuda_subrogacion`**. |
| **`desconocida`** | N/A (en `free_preview` o sin boleta) | En `free_preview`, asignar peso medio a hipótesis TRe + seguros. En `express_paid`, marcar como **bloqueante de auditoría exacta** y solicitar foto de contrato/boleta. | Solicitar plan de pagos inicial y último aviso de cuota antes de emitir dictamen definitivo. |

---

## 4. Matriz de Decisión por Tipo de Crédito (6 Tipos)

Cada tipo de crédito en Bolivia tiene un marco regulatorio, estructura de seguros y palancas de ahorro distintas. El motor aplica las siguientes reglas específicas:

| Tipo de Crédito | Marco Regulatorio Clave (Ley 393 / RNSF / DS) | Modalidad de Tasa Típica y Regla TRe | Seguros Críticos a Auditar | Palancas Principales de Solución (en orden) |
| :--- | :--- | :--- | :--- | :--- |
| **`vivienda`** (Vivienda sin interés social) | Ley 393, RNSF (transparencia de tasas, PRM, endoso de pólizas), normativa de diferimiento (Ley 1670 / DS 5503-5630) | Frecuente `mixta_fija_luego_variable` o `variable_tre_spread` (`TRe_MN` o `TRe_ME`). Alto impacto por plazo largo (15–30 años). | **Desgravamen** (sobre saldo insoluto, alto peso en Bs.) + **Todo Riesgo Inmueble**. | 1. Auditoría TRe + notificación previa (PRM/ASFI)<br>2. Endoso/revisión de seguros<br>3. Compra de deuda (subrogación) o reprogramación de plazo |
| **`vivienda_interes_social`** | **Ley N° 393 y DS de Tasas Máximas de Vivienda de Interés Social** (techos fijos según valor del inmueble en UFV) | **Tasa fija regulada con techo máximo legal.** No aplica transición a tasa variable por encima del techo. | **Desgravamen** + **Todo Riesgo Inmueble** (verificar que no se cobren primas o comisiones que burlen el techo de tasa). | 1. **Reclamo directo PRM/ASFI** si la tasa efectiva supera el techo legal o hubo alza unilateral<br>2. Revisión de seguros/diferimiento sin capitalización<br>3. Reprogramación protegida |
| **`consumo`** | Ley 393, RNSF (derecho a información desglosada, prohibición de cobros no pactados, PRM) | `fija` o `mixta_fija_luego_variable`. Tasas de mercado libres y altas. | **Seguro de Desgravamen** + **Seguro de Cesantía** (frecuente sobrecosto o cobro sin cobertura efectiva) + comisiones. | 1. Revisión/reclamo de **cesantía y comisiones** (PRM)<br>2. **Compra de deuda** hacia banco con menor tasa en Benchmark<br>3. Reprogramación |
| **`pyme`** (PyME / Productivo) | **Ley N° 393 (techos de tasa activa para sector productivo)** + normativa de diferimiento y reprogramación sin multas (Ley 1670 / DS 5503-5630) | Si `isProductiveSector === true`, sujeta a **techo máximo productivo** según tamaño de unidad económica. Puede ser `fija` o `variable_tre_spread` sin exceder el techo. | **Desgravamen** + garantías/seguros de activos productivos. | 1. Verificar cumplimiento de **techo productivo** y **no capitalización de intereses diferidos** (PRM/ASFI)<br>2. Reprogramación acorde a flujo de caja<br>3. Auditoría TRe |
| **`microcredito`** | Ley 393 (techos si es microcrédito productivo; libre en comercio/servicios), RNSF (transparencia en cuotas frecuentes y cobros administrativos) | Usualmente `fija` en `BOB`. Riesgo alto en cobros administrativos, gastos de evaluación/renovación y mora. | **Desgravamen** + microseguros asociados (verificar consentimiento y desglose claro). | 1. Auditoría de **cobros administrativos / microseguros no informados** (PRM)<br>2. Reprogramación sin penalidades<br>3. Verificación de techo si es productivo |
| **`vehiculo`** | Ley 393, RNSF (transparencia y **derecho de endoso de póliza externa**) | `fija` o `mixta_fija_luego_variable`. Plazo medio (3–7 años). | **Seguro Todo Riesgo Automotor** (mayor peso que desgravamen) + **Desgravamen**. | 1. **Endoso de póliza Todo Riesgo** más económica (si el benchmark muestra prima inflada)<br>2. Auditoría de fin de periodo fijo / TRe<br>3. Reprogramación / compra de deuda |

---

## 5. Matriz de Reglas por Síntoma del Cliente

Esta matriz conecta lo que el cliente reporta en el simulador, chat o formulario de cierre con las 4 bases de conocimiento:

| Síntoma (`ClientSymptom`) | Causa Técnica Prioritaria | Base Normativa ASFI / Legal | Validación en Benchmark Bancos | Filtro de Noticias (`FINANCIAL_NEWS_BOLIVIA`) | Ruta y Visibilidad |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`cuota_subio_sin_aviso`** | Ajuste TRe sin notificación previa, alza unilateral o cambio de prima de seguro | RNSF (obligación de información previa y desglose); Ley 393; DS 5776 | Comparar tasa actual vs. tarifario público del mismo banco | Categorías: `asfi`, `bcb` (aviso TRe y prohibición de alzas unilaterales) | **PRM / ASFI** (`express_paid`: cálculo exacto + plantilla PRM) |
| **`fin_periodo_tasa_fija`** | Transición contractual de tasa fija inicial a `TRe + Spread` | RNSF (transparencia contractual); Ley 393 | Comparar `TRe + Spread` resultante vs. tasa de compra de deuda en otros bancos | Categoría: `bcb` (evolución de la TRe) | **Auditoría TRe** + **Compra de Deuda / Reprogramación** |
| **`aumento_seguro_desgravamen`** | Recálculo de prima sobre monto original vs. saldo insoluto, o alza de tarifa | RNSF (transparencia de primas y respaldo contractual de seguros) | Comparar `desgravamenRatePerMil` vs. mínimo/promedio del mercado (`BOLIVIA_BANKS`) | Categoría: `seguros` / `asfi` | **PRM por seguro** + **PLUS Verificación de Cobertura** |
| **`cobro_cesantia_o_comision`** | Prima de cesantía o gasto administrativo sin desglose o sin consentimiento | RNSF (prohibición de comisiones/gastos no autorizados en tarifario público) | Verificar si el tarifario público del banco contempla la comisión | Categoría: `asfi` / `seguros` | **Reclamo PRM** por cobro indebido o desvinculación |
| **`post_diferimiento_subio_cuota`** | Capitalización indebida de intereses diferidos o multas tras diferimiento | **Ley 1670 / DS 5503-5630** (prohíbe multas, penalidades y capitalización de intereses diferidos) | Verificar políticas de reprogramación post-diferimiento | Categoría: `diferimiento` | **Reclamo PRM / ASFI de Alta Prioridad** |
| **`trabas_reprogramacion`** | Negativa o cobro de penalidad para reestructurar plan de pagos | RNSF / normativa de alivio financiero (reprogramación sin penalidades) | Identificar bancos competidores abiertos a compra de deuda | Categoría: `diferimiento` / `asfi` | **PRM formal** solicitando reprogramación o **Subrogación** |
| **`banco_no_responde_prm`** | Vencimiento de plazo de respuesta en Punto de Reclamo del banco | RNSF (plazos obligatorios de respuesta PRM y escalamiento a **Defensoría del Consumidor Financiero ASFI**) | N/A | Categoría: `asfi` | **Escalamiento directo a ASFI** con código PRM |
| **`tasa_alta_vs_mercado`** | Spread alto o tasa fija vieja por encima de ofertas actuales | Ley 393 (techos para vivienda social / productivo; libre competencia en otros) | Calcular ahorro neto de **Compra de Deuda** descontando gastos de subrogación | Categoría: `tasas` | **Compra de Deuda / Subrogación** o renegociación |
| **`impacto_tipo_cambio_usd_ufv`** | Variación de UFV o comisiones de conversión en USD | Contratos en USD/UFV vs. comisiones de cambio reguladas por ASFI | Verificar si el banco ofrece conversión a `BOB` o reprogramación en moneda nacional | Categoría: `bcb` / `tasas` | **Auditoría mixta** (aislar UFV/USD vs. tasa) + evaluar conversión a `BOB` |

---

## 6. Lógica de Puntuación, Estimación de Ahorro y Reglas de Filtrado

### 6.1. Evolución del Score de Viabilidad (`0–100`)

El motor actual ([`diagnostic.ts`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/lib/diagnostic.ts#L43-L61)) usa un puntaje discreto de `1` a `8`. El nuevo motor normaliza la viabilidad en una escala `0–100` para mayor precisión:

1. **Magnitud del alza (`0–30 pts`):**
   - `increasePercent >= 12%` o `increaseAmountBs >= 250`: `+30 pts`
   - `increasePercent >= 6%` o `increaseAmountBs >= 100`: `+20 pts`
   - Menor a lo anterior: `+10 pts`
2. **Sensibilidad regulatoria y de plazo por tipo de crédito (`0–25 pts`):**
   - `vivienda_interes_social` o `pyme` (con techo legal): `+25 pts`
   - `vivienda` o `vehiculo`: `+20 pts`
   - `microcredito` o `consumo`: `+15 pts`
   - `otro`: `+10 pts`
3. **Señales de anomalía contractual / normativa (`0–30 pts`):**
   - `rateModality === 'fija'` con alza de tasa o `rateDiscrepancyPct > 0.05%`: `+30 pts` (prioridad máxima)
   - `hadDeferral === true` con síntoma `post_diferimiento_subio_cuota`: `+25 pts`
   - `priorNoticeReceived === false` con síntoma `cuota_subio_sin_aviso`: `+20 pts`
   - `hasInsuranceIncrease === true` o sobrecosto en benchmark de desgravamen/cesantía: `+15 pts`
4. **Exposición cambiaria / moneda (`0–15 pts`):**
   - `USD` o `UFV`: `+15 pts` (por doble impacto de tasa + conversión/indexación)
   - `BOB`: `+5 pts`

**Clasificación final:**
- `viabilityScore >= 65` → **`alta`** (Alta Viabilidad de Reclamo PRM/ASFI, Reprogramación o Compra de Deuda)
- `35 <= viabilityScore < 65` → **`media`** (Viabilidad Media — Posible ajuste de tasa/seguros o reprogramación)
- `viabilityScore < 35` → **`baja`** (Viabilidad Moderada — Verificación preventiva y optimización de seguros)

### 6.2. Cálculo de Ahorro Estimado

- **En `free_preview`:** Se mantiene la lógica conservadora actual de [`calculateFreeDiagnostic`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/lib/diagnostic.ts#L63-L79) (recuperación parcial del alza percibida combinada con ahorro estructural de `4.5%` a `16%` de la cuota actual, redondeado a decenas y múltiplos de 50 anuales).
- **En `express_paid`:** Se desglosa en 3 componentes reales:
  1. `fromRateOrTReBs`: Diferencia mensual exacta entre la cuota con `observedRatePct` y la cuota recalculada con `expectedRatePct` (o techo legal Ley 393).
  2. `fromInsuranceBs`: `(desgravamenAmountBs - benchmarkMinDesgravamenBs) + cesantiaExcedenteBs + todoRiesgoExcedenteBs`.
  3. `fromReprogrammingBs`: Reducción de cuota proyectada al extender plazo o subrogar deuda a la tasa promedio de mercado del Benchmark.

### 6.3. Reglas de Filtrado de Noticias (`FINANCIAL_NEWS_BOLIVIA`)

Para evitar mostrar avisos genéricos cuando la base crezca:
1. **Filtrado estricto:** Seleccionar noticias cuya lista `creditTypes` incluya el `creditType` del cliente (o `'all'`), y cuya lista `banks` incluya `bankName` (o `'all'`).
2. **Priorización por síntoma:**
   - Si incluye `post_diferimiento_subio_cuota` → priorizar noticias categoría `diferimiento`.
   - Si incluye `cuota_subio_sin_aviso` o `fin_periodo_tasa_fija` → priorizar noticias categoría `bcb` (`TRe`) y `asfi`.
   - Si incluye `aumento_seguro_desgravamen` o `cobro_cesantia_o_comision` → priorizar noticias categoría `seguros`.
3. **Límite por nivel:** Máximo **2–3 noticias** en `free_preview` (resumen corto + impacto) y hasta **5 fichas citables** en el bloque *"Contexto normativo y noticias recientes"* del entregable `express_paid`.
