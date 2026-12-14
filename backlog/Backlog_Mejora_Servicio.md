---
tags:
  - backlog
  - producto
  - conocimiento
  - credito-asesor
  - bolivia
estado: en-refinamiento
marca: Crédito Asesor
producto_mvp: Diagnóstico Express de Cuota (Bs. 35)
fecha_creacion: 2026-12-10
ultima_revision: 2026-12-10
---

# Backlog de Mejora del Servicio — Crédito Asesor

> [!info] Propósito de este documento
> Backlog vivo en formato Obsidian para priorizar, refinar y marcar (`[x]`) las mejoras de la base de conocimiento y datos del servicio **Crédito Asesor** / **Diagnóstico Express de Cuota**.
> Puedes editar prioridades, añadir notas debajo de cada bloque o mover ítems entre fases conforme avances.

## Leyenda rápida
- **Prioridad:** `P0` (Impacto directo en venta/diagnóstico) · `P1` (Diferenciación y precisión) · `P2` (Automatización y escala)
- **Estado actual en código:** Hoy el MVP usa datos estáticos en `src/data/knowledgeBase.ts` (`FINANCIAL_NEWS_BOLIVIA`, `asfiContext`, `BOLIVIA_BANKS`).

---

## 1. Base de Datos / Conocimiento de Noticias de Créditos en Bolivia
**Objetivo:** Mantener al cliente informado con contexto real y actualizado sobre créditos en Bolivia, para darle feedback inmediato y aumentar la confianza en el diagnóstico y el reclamo/reprogramación.

### Tareas de definición y estructura
- [ ] **[P0] Definir esquema estándar de noticia financiera** (título, fecha publicación, fuente oficial/medio, categoría: `tasas` / `diferimiento` / `asfi` / `bcb` / `seguros`, resumen corto, impacto práctico en la cuota del cliente, vigencia/estado).
- [ ] **[P0] Definir flujo de curación y frecuencia de actualización** (ej. revisión semanal o quincenal manual vs. semi-automática, con responsable y checklist de verificación de fuente).
- [ ] **[P1] Clasificar noticias por tipo de crédito y banco afectado** (vivienda, vivienda de interés social, consumo, PyME, microcrédito) para filtrar lo relevante según el perfil del cliente.

### Tareas de contenido inicial
- [ ] **[P0] Ampliar `FINANCIAL_NEWS_BOLIVIA`** más allá de los 3 avisos iniciales, incorporando comunicados recientes del BCB, ASFI, Ministerio de Economía y medidas de alivio/reprogramación vigentes.
- [ ] **[P1] Vincular cada noticia a una "Acción recomendada para el cliente"** (ej. *qué revisar en tu boleta*, *cuándo pedir PRM*, *qué documento adjuntar*).
- [ ] **[P2] Historial de noticias archivadas** (para no borrar contexto antiguo que aún explique cambios de cuotas pasados en planes de pago de años anteriores).

### Integración en el servicio
- [ ] **[P0] Mostrar noticias relevantes en el feedback post-simulación / chat** según el banco o problema que reportó el cliente (ej. alza por TRe, diferimiento o seguro).
- [ ] **[P1] Incluir bloque "Contexto normativo y noticias recientes" en el entregable del Diagnóstico Express** (WhatsApp/PDF) para respaldar el informe frente al banco.

> [!note] Notas de refinamiento (Módulo 1)
> - *Fuentes sugeridas a validar:* ASFI (comunicados y circulares), BCB (notas de prensa), Asobán, medios económicos locales.
> - *Agregar aquí tus ideas o ajustes:* 

---

## 2. Base de Datos / Conocimiento de Regulación ASFI Actual
**Objetivo:** Contar con una base de conocimiento normativa estructurada, trazable y actualizada (RNSF, Ley 393, Decretos Supremos y circulares) que respalde tanto al agente IA como los informes y cartas PRM/ASFI.

### Tareas de estructura normativa
- [ ] **[P0] Definir taxonomía de la base normativa ASFI** por tema:
  - Tasas de interés activas, límites y tasas variables (`TRe + Spread`).
  - Seguros asociados a créditos (desgravamen, cesantía, todo riesgo) y transparencia de primas.
  - Comisiones, gastos administrativos y cobros prohibidos.
  - Reprogramación, refinanciamiento y diferimientos.
  - Punto de Reclamo (PRM) y Defensoría del Consumidor Financiero (plazos y causales).
- [ ] **[P0] Estandarizar ficha por norma/artículo** (código/referencia exacta, título, fecha de vigencia o última modificación, texto clave resumido en lenguaje simple, cuándo aplica en un reclamo y enlace/referencia al documento oficial).
- [ ] **[P1] Control de versiones normativas** (registrar qué cambió cuando ASFI emite una circular modificatoria a la RNSF o un nuevo DS).

### Tareas de contenido y validación
- [ ] **[P0] Expandir `asfiContext`** (actualmente 4 puntos generales) a fichas citables con artículos/libros de la **Recopilación de Normas para Servicios Financieros (RNSF)** y **Ley N° 393 de Servicios Financieros**.
- [ ] **[P0] Documentar plazos oficiales de respuesta de PRM y escalamiento a ASFI** (días hábiles por tipo de reclamo, requisitos mínimos de admisión y causales de rechazo).
- [ ] **[P1] Crear biblioteca de "Argumentos tipo y plantillas PRM"** mapeadas a cada incumplimiento frecuente (alza unilateral, falta de notificación de TRe, cobro de seguro no informado, trabas en reprogramación).

### Integración en el servicio
- [ ] **[P0] Conectar la base ASFI al motor del chat (`chatEngine`)** para que cite el respaldo normativo correcto sin alucinar artículos ni plazos.
- [ ] **[P1] Buscador interno / tags por síntoma del cliente** (ej. *"me subió el seguro"* → muestra norma exacta + qué exigir al banco).

> [!note] Notas de refinamiento (Módulo 2)
> - *Cuidado clave:* Verificar siempre que cada cita normativa corresponda a normativa vigente y no a circulares derogadas.
> - *Agregar aquí tus ideas o ajustes:* 

---

## 3. Base de Datos / Conocimiento de Benchmark de Otros Bancos (Tasas y Seguros)
**Objetivo:** Pasar de una simple lista de nombres de bancos (`BOLIVIA_BANKS`) a una matriz comparativa real de tasas, seguros y condiciones para detectar sobrecostos y oportunidades de compra de deuda o reprogramación.

### Tareas de diseño de la matriz
- [ ] **[P0] Definir entidades a monitorear** (bancos múltiples, PyME, cooperativas abiertas principales e IFDs más consultadas por los clientes).
- [ ] **[P0] Definir campos mínimos del benchmark por entidad y producto**:
  - Tipo de crédito (vivienda, vivienda social, consumo, PyME, microcrédito).
  - Rango de tasa fija y tasa variable (`TRe + Spread`, indicando moneda Bs./USD si aplica).
  - Tasa/prima de **Seguro de Desgravamen** (por mil mensual o % anual) y si aplica sobre saldo insoluto o monto original.
  - Otros seguros habituales (cesantía, todo riesgo vehículo/inmueble) y condiciones de endoso de póliza externa.
  - Comisiones administrativas / gastos de evaluación / penalidades por pago anticipado o compra de deuda.
  - Fecha de último relevamiento y fuente (tarifario público en web del banco / ASFI).

### Tareas de levantamiento de datos
- [ ] **[P0] Levantar tarifarios públicos de los 5-6 bancos con mayor volumen de clientes** (ej. Banco Unión, BNB, BMSC, Bisa, Banco Ganadero, BancoSol / FIE).
- [ ] **[P1] Completar matriz con el resto de entidades de `BOLIVIA_BANKS`** y cooperativas/IFDs relevantes.
- [ ] **[P1] Definir calendario de actualización de tarifarios** (mensual o trimestral) y alertas cuando un banco cambie su tasa de desgravamen o condiciones.

### Integración en el servicio
- [ ] **[P0] Comparador interno para el Diagnóstico Express:** dado el banco, tipo de crédito, tasa y seguro del cliente, mostrar dónde está respecto al promedio/mínimo del mercado.
- [ ] **[P1] Detectar viabilidad de "Compra de deuda / Subrogación"** cuando la diferencia de tasa + seguro frente a otro banco justifique el trámite.

> [!note] Notas de refinamiento (Módulo 3)
> - *Nota práctica:* En Bolivia los tarifarios están publicados por norma en la web de cada entidad financiera; guardar URL directa al PDF/tabla de cada banco facilita la actualización.
> - *Agregar aquí tus ideas o ajustes:* 

---

## 4. Métrica TRe (BCB) y su Modificación en el Tiempo
**Objetivo:** Contar con una métrica financiera y de auditoría basada en la **Tasa de Referencia (TRe)** del Banco Central de Bolivia (BCB) para incluir en el informe pagado del **Diagnóstico Express (Bs. 35)** (sin regalar el análisis en la web gratuita) y validar si el ajuste del banco fue justo.

### Tareas de datos e historial (Scraping / Automatización BCB)
- [ ] **[P0] Definir estructura de la métrica TRe**:
  - TRe actual oficial en **Moneda Nacional (Bs.)** (y soporte opcional para `ME` USD / `UFV`).
  - Serie histórica de **12 a 36 meses** (Periodo Año/Mes, valor TRe %, variación mensual en puntos porcentuales/`pb`, fecha de publicación).
- [ ] **[P0] Implementar scraping o lectura automática mensual desde la web/PDF oficial del BCB** para mantener la serie actualizada sin carga manual repetitiva.
- [ ] **[P0] Cargar historial inicial de los últimos 12-36 meses** como base para comparativas inmediatas.

### Tareas de cálculo y auditoría
- [ ] **[P0] Comparativa simple vs. fecha del crédito:** contrastar la TRe actual (MN Bs.) frente a la TRe vigente en la fecha de desembolso o última revisión del cliente.
- [ ] **[P1] Documentar la regla contractual `TRe + Spread`** (periodicidad de revisión: mensual/trimestral/semestral/anual y fecha de corte por banco) y validar simetría de ajuste y notificación previa.

### Integración en el servicio (Solo Informe Pagado Bs. 35)
- [ ] **[P0] Bloque "Métrica TRe y Auditoría de Ajuste" exclusivo del Diagnóstico Express (Bs. 35):** mostrar al cliente la TRe actual, su variación en el tiempo y si la variación de su cuota coincide o no con el BCB.
- [ ] **[P2] Visualización/tabla resumida para el entregable** (WhatsApp/PDF) que respalde un eventual reclamo en PRM/ASFI.

> [!note] Notas de refinamiento (Módulo 4)
> - **Decisión cerrada (2026-12-11):** La métrica de TRe no se muestra completa gratis en la landing; queda reservada para el informe pagado de **Bs. 35**.
> - **Fuente:** Lectura automática / scraping mensual de publicaciones oficiales del BCB.
> - *Agregar aquí tus ideas o ajustes:* 

---

## 5. Arquitectura Transversal y Siguientes Pasos (Opcional / Mejora Continua)
- [ ] **[P0] Decidir dónde vivirán estas 4 bases en la etapa actual** (ej. archivos JSON/TS versionados en `src/data/` para el MVP vs. tablas en Supabase/SQL cuando crezca el volumen).
- [ ] **[P1] Definir qué parte es pública** (resumen en landing/simulador/chat) y qué parte es **ventaja competitiva interna** (matriz completa para elaborar el Diagnóstico Express de Bs. 35 y la Asesoría de Bs. 250).
- [ ] **[P1] Agregar panel simple o script de validación** para revisar fechas de última actualización y evitar datos vencidos en producción.

---

## Registro de Cambios y Refinamientos
| Fecha | Cambio / Decisión | Responsable |
| :--- | :--- | :--- |
| 2026-12-10 | Creación inicial del backlog con los 4 pilares de conocimiento | Equipo Crédito Asesor |
