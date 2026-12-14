# Plan de Investigación de Créditos, Regulación en Cámaras y Rutina Diaria de Noticias de Valor

> **Propósito:** Establecer una metodología práctica y repetible para investigar y mantener actualizadas dos bases de conocimiento en **Crédito Asesor (Bolivia)**:
> 1. **Base Estructural y Regulatoria (Créditos, Bancos y Cámaras):** información verificada sobre condiciones bancarias, tasas, seguros y nueva normativa en trámite o aprobada en Cámaras Legislativas y entes reguladores.
> 2. **Base Dinámica de Noticias y Rutina Diaria:** protocolo diario de monitoreo, filtrado y publicación donde **solo llega al cliente lo que genera valor práctico e inmediato** para proteger o reducir su cuota.

---

## 1. Arquitectura de las Dos Bases y su Relación con el Producto

Ambas bases alimentan el motor de reglas ([`docs/REGLAS_POR_CREDITO_Y_TRE.md`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/docs/REGLAS_POR_CREDITO_Y_TRE.md)), el catálogo de conocimiento ([`src/data/knowledgeBase.ts`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/data/knowledgeBase.ts)) y los entregables del Diagnóstico Express ([`docs/FEEDBACK_CLIENTE_Y_ENTREGABLES.md`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/docs/FEEDBACK_CLIENTE_Y_ENTREGABLES.md)).

| Base | Qué almacena | Frecuencia de actualización | Dónde impacta al cliente |
| :--- | :--- | :--- | :--- |
| **Base 1: Créditos, Bancos y Regulación en Cámaras** | Tarifarios de bancos, tasas TRe (BCB), seguros (APS/bancos), techos Ley 393, circulares ASFI y proyectos/leyes en Diputados y Senadores. | Semanal (bancos/cámaras) y mensual (TRe BCB / tarifarios) + alertas extraordinarias. | Auditoría de cuota en **Diagnóstico Express**, comparativa de compra de deuda y respaldo normativo exacto para reclamos PRM/ASFI. |
| **Base 2: Noticias y Alertas Diarias de Valor** | Hechos vigentes o inminentes filtrados por impacto real en el bolsillo del prestatario (`FINANCIAL_NEWS_BOLIVIA`). | **Rutina diaria** (15–25 min/día). | Tarjetas en el Simulador Gratuito (máx. 2–3 relevantes), argumentos en el Chat IA y bloque "Contexto normativo reciente" en informes. |

---

## 2. Base 1: Plan de Investigación de Créditos, Bancos y Regulación en Cámaras

### 2.1. Qué investigar sobre Créditos, Bancos y Seguros (Benchmark de Mercado)

Para poder decirle al cliente si su cuota, tasa o seguro está fuera de mercado, se debe levantar una ficha estandarizada por cada entidad financiera relevante en Bolivia (ej. Banco Unión, BNB, Mercantil Santa Cruz, Bisa, BCP, Ganadero, Económico, Fassil/cartera transferida, FIE, Prodem, Fortaleza, Sol, Ecofuturo).

**Variables obligatorias por entidad y tipo de crédito** (`vivienda`, `vivienda_interes_social`, `consumo`, `pyme`, `microcredito`, `vehiculo`):

1. **Tasas y Modalidad:**
   - Tasa fija inicial vs. tasa variable (`TRe + Spread`).
   - Frecuencia de revisión de la TRe (mensual, trimestral, semestral, anual).
   - Comisiones de apertura, mantenimiento o prepago/amortización extraordinaria.
2. **Seguros asociados al crédito:**
   - **Seguro de Desgravamen:** tasa por mil mensual (ej. `0.50‰` a `0.85‰`), si se calcula sobre **saldo insoluto** o monto original, y si aceptan **endoso de póliza externa**.
   - **Seguro de Cesantía / Todo Riesgo / Incendio:** cuándo es obligatorio, costo aproximado y cobertura real.
3. **Políticas de Reprogramación y Compra de Deuda:**
   - Requisitos de días de mora o al día para reprogramar.
   - Si ofrecen compra de deuda / subrogación, hasta qué porcentaje de liquidez o plazo amplían y si absorben gastos notariales/avaluos.
4. **Canales de Reclamo (PRM):**
   - Correo oficial, formulario web o dirección del Punto de Reclamo (PR) de cada banco y tiempos de respuesta habituales.

**Fuentes primarias para Base 1 (Bancos y Tasas):**
- **BCB (Banco Central de Bolivia):** serie histórica y vigente de la **TRe** (Moneda Nacional `MN`, Moneda Extranjera `ME` y `UFV`) y reportes de tasas activas.
- **ASFI:** Tarifarios publicados, Recopilación de Normas para Servicios Financieros (**RNSF**), Cartas Circulares y reportes de tasas máximas por sector (Ley N° 393).
- **APS (Autoridad de Fiscalización y Control de Pensiones y Seguros):** normativa sobre seguros de desgravamen, endosos y tarifas referenciales.
- **Portales oficiales de cada banco:** secciones de *Tarifario de Servicios*, *Tasas de Interés* y *Requisitos de Crédito* (guardar captura o PDF con fecha de consulta).

---

### 2.2. Qué investigar sobre Nueva Regulación en Cámaras y Entes del Estado

El cliente necesita saber **qué cambia hoy** y **qué podría cambiar pronto** sin caer en pánico ni falsas expectativas. Por eso, la investigación legislativa y regulatoria se divide por **estado del trámite**:

| Nivel de Madurez | Origen / Institución | Qué buscar | Cómo se comunica al cliente |
| :--- | :--- | :--- | :--- |
| **Nivel A: Vigente y Exigible** | **Gaceta Oficial de Bolivia** (Leyes promulgadas, Decretos Supremos) y **ASFI** (Resoluciones / Cartas Circulares). | Reglamentos operativos, plazos para bancos, prohibiciones de cobro, techos de tasas, reglas de diferimiento o reprogramación. | **Acción directa:** *"Aplica hoy. Puedes exigir esto en tu banco / PRM."* |
| **Nivel B: Sancionado / Pendiente de Promulgación o Reglamentación** | **Asamblea Legislativa Plurinacional** (Pleno / Presidencia) y **MEFP** (Ministerio de Economía). | Leyes aprobadas en ambas Cámaras esperando promulgación o decreto reglamentario de ASFI. | **Alerta preventiva:** *"Aprobado en Asamblea, pendiente de reglamento ASFI para exigir en ventanilla."* |
| **Nivel C: En Tratamiento en Cámaras** | **Cámara de Diputados** y **Cámara de Senadores** (Comisiones de Economía, Planificación, Finanzas). | Proyectos de Ley sobre alivio financiero, nuevos diferimientos, topes de interés, condonación de multas o regulación de seguros. | **Solo si pasa a Comisión/Pleno con dictamen favorable.** No publicar borradores sin respaldo para no generar falsas esperanzas. |

**Checklist semanal de investigación en Cámaras y Reguladores (1 vez por semana, ej. lunes o jueves):**
1. Revisar agenda semanal y aprobaciones en **Cámara de Diputados** y **Cámara de Senadores** (filtrar palabras clave: *crédito, diferimiento, reprogramación, ASFI, Ley 393, tasas de interés, bancos, prestatarios, seguros*).
2. Revisar publicaciones nuevas en **Gaceta Oficial de Bolivia** (Leyes y Decretos Supremos económicos/financieros).
3. Revisar sección de *Normativa / Circulares / Comunicados* de **ASFI** y *Comunicados / TRe* del **BCB**.
4. Registrar cada hallazgo en una ficha con: `ID`, `Fecha`, `Institución`, `Estado (Nivel A/B/C)`, `A quién afecta (tipo de crédito)`, `Resumen en 2 líneas` y `Acción concreta del cliente`.

---

## 3. Base 2: Rutina Diaria de Actualización de Noticias y Filtro de Valor

El objetivo de esta rutina es **dedicar máximo 20 minutos al día** para mantener la web y el chat vivos con información útil, garantizando que **el cliente solo vea lo que le sirve para tomar una decisión o defender su dinero**.

### 3.1. Fuentes Diarias (Máximo 6–8 fuentes confiables)

No navegar sin rumbo. Revisar siempre en este orden:
1. **Oficiales (Prioridad 1):** Comunicados de **ASFI**, **BCB**, **Ministerio de Economía (MEFP)** y **APS**.
2. **Legislativo (Prioridad 2):** Notas oficiales de **Cámara de Diputados** y **Cámara de Senadores** sobre leyes económicas/financieras.
3. **Prensa económica boliviana (Prioridad 3):** Secciones de Economía de medios nacionales confiables (ej. *El Deber - Dinero*, *Página Siete / Visión 360*, *Los Tiempos - Economía*, *La Razón - Financiero*, *ABI*, *Economía Bolivia*) para detectar anuncios de bancos, quejas masivas de prestatarios o cambios de tasas.

---

### 3.2. El Filtro de Valor al Cliente ("Semáforo de Publicación")

Antes de pasar cualquier noticia a la base visible (`FINANCIAL_NEWS_BOLIVIA`), debe aprobar **las 3 preguntas del Filtro de Valor**:

1. **¿Afecta el bolsillo o los derechos de un prestatario?** *(Cuota, tasa, seguro, plazo, mora, reclamo PRM/ASFI).*
2. **¿Es verificable con fuente oficial o dato concreto?** *(Tiene número de circular, decreto, proyecto en pleno, tasa publicada o comunicado oficial).*
3. **¿El cliente puede hacer algo concreto con esta información hoy?** *(Revisar su boleta, presentar carta en PR, pedir endoso de seguro, esperar reglamento, cotizar compra de deuda).*

> [!IMPORTANT]
> **Regla de Oro:** Si la respuesta a cualquiera de las 3 preguntas es **NO**, la noticia se **descarta** (o queda solo como nota interna de contexto para el equipo, **nunca** visible al cliente).

#### Ejemplos de Qué SÍ mostrar vs. Qué NO mostrar

| Qué SÍ se publica (Genera Valor) | Qué NO se publica (Ruido) |
| :--- | :--- |
| *"ASFI emite circular recordando que el seguro de desgravamen debe calcularse sobre saldo insoluto y permite endoso."* | *"Economista opina en entrevista que la economía crecerá 2% este año."* |
| *"BCB publica TRe de diciembre en MN y ME: baja/sube X puntos respecto al mes anterior."* | *"Banco X inaugura nueva sucursal o lanza campaña publicitaria de marca."* |
| *"Cámara de Diputados aprueba en grande y detalle proyecto de ley de reprogramación; pasa al Senado."* | *"Diputado declara a la prensa que presentará una idea de ley la próxima semana."* |
| *"Asoban / ASFI aclara plazo máximo de respuesta en Puntos de Reclamo (PR)."* | *"Noticias internacionales de la FED o criptomonedas sin impacto directo en cuotas en Bolivia."* |

---

### 3.3. Rutina Operativa Diaria (20 minutos)

| Horario / Bloque | Duración | Acción | Resultado |
| :--- | :--- | :--- | :--- |
| **1. Barrido de Fuentes** | 8 min | Revisar ASFI, BCB, Cámaras (solo notas económicas) y 2–3 portales económicos locales. | Lista corta de 1 a 3 candidatos del día (o 0 si no hay nada relevante). |
| **2. Filtro de Valor y Verificación** | 5 min | Aplicar las 3 preguntas del Semáforo. Contrastar siempre prensa con fuente primaria (Gaceta/ASFI/BCB/Asamblea). | Descartar ruido; quedar solo con hechos verificados Nivel A o B (o C avanzado). |
| **3. Redacción en Formato Cliente** | 5 min | Traducir jerga legal/bancaria a lenguaje simple usando la estructura de `FinancialNewsItem` (ver sección 3.4). | Ítem listo con `title`, `summary`, `impact` y `dateLabel`. |
| **4. Publicación y Limpieza** | 2 min | Actualizar la base (máx. 3–5 noticias vigentes activas en portada; archivar las que perdieron vigencia). | El cliente siempre ve información fresca, corta y accionable. |

---

### 3.4. Formato Estándar de Traducción para el Cliente

Cada noticia o cambio regulatorio que pase el filtro debe redactarse en **máximo 3 bloques cortos**, compatibles con `FINANCIAL_NEWS_BOLIVIA` en [`src/data/knowledgeBase.ts`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/data/knowledgeBase.ts#L6-L31):

- **`title` (Máx. 90 caracteres):** Qué pasó + entidad/norma clave.
  *Ejemplo:* `Cámara de Diputados aprueba proyecto de alivio para créditos reprogramados`
- **`summary` (Máx. 2 líneas):** El hecho objetivo y a qué créditos/monedas aplica, sin tecnicismos innecesarios.
- **`impact` (El "Qué hago yo"):** Acción concreta que protege al cliente o justifica hacer su Diagnóstico Express.
  *Ejemplo:* `Si tu banco te cobró intereses adicionales tras un diferimiento, guarda tus boletas: este respaldo fortalece tu reclamo ante PRM/ASFI.`
- **`dateLabel` + Etiquetas internas:** Ej. `ASFI · Normativa vigente` o `Asamblea · En trámite (Senado)` + etiquetas de segmento (`vivienda`, `consumo`, `pyme`, `seguros`, `tre`) para mostrar al cliente **solo las noticias ligadas a su problema**.

---

## 4. Estructura Sugerida de Almacenamiento (Para Escalar sin Caos)

Para que la investigación no quede suelta en chats o documentos dispersos, se recomienda organizar el repositorio de conocimiento en 3 archivos o tablas estructuradas:

1. **`base_bancos_y_creditos.json` / tabla `bank_benchmarks`:**
   - Campos: `bank_name`, `credit_type`, `currency`, `rate_type`, `spread_pct`, `desgravamen_per_mil`, `allows_insurance_endorsement`, `debt_buyout_available`, `prm_contact`, `last_verified_at`.
2. **`radar_camaras_y_regulacion.md` (o tabla `regulatory_tracker`):**
   - Campos: `id`, `institution` (Diputados, Senadores, ASFI, BCB, APS, Gaceta), `norm_number`, `status` (`vigente` | `sancionada` | `en_comision`), `affected_credits`, `client_impact_summary`, `source_url`, `updated_at`.
3. **`FINANCIAL_NEWS_BOLIVIA` (en [`src/data/knowledgeBase.ts`](file:///c:/Users/Juan%20Pablo/Desktop/Asesoria%20Financiera/src/data/knowledgeBase.ts) o tabla `financial_news`):**
   - Solo contiene las **3 a 6 noticias/alertas más valiosas y vigentes** del momento, etiquetadas por síntoma (`cuota_subio_sin_aviso`, `aumento_seguro_desgravamen`, `post_diferimiento_subio_cuota`, etc.) para que el simulador y el chat muestren únicamente lo relevante para cada usuario.

---

## 5. Plan de Implementación por Fases

- **Fase 1 — Semana 1 (Arranque Manual Ordenado):**
  - Levantar fichas de los 6 bancos principales (tasas, TRe, desgravamen, PRM).
  - Crear el registro inicial de regulación vigente (Ley 393, RNSF, DS vigentes, proyectos activos en Cámaras).
  - Iniciar la rutina diaria de 20 minutos aplicando el Semáforo de Valor.
- **Fase 2 — Semana 2–3 (Segmentación en la Web):**
  - Etiquetar `FINANCIAL_NEWS_BOLIVIA` por tipo de crédito y síntoma para que el usuario vea solo 1–2 noticias alineadas a su caso en `FreeDiagnostic.tsx`.
  - Mantener la frontera de valor: la noticia da contexto y urgencia gratis; el cálculo exacto de su caso y la cita de artículos quedan en el **Diagnóstico Express**.
- **Fase 3 — Mes 2 (Semi-automatización):**
  - Configurar alertas/RSS o un script diario que recopile comunicados de ASFI, BCB, Gaceta y Cámaras, los resuma con IA bajo el Filtro de Valor y los deje en cola para aprobación en 5 minutos antes de publicarse.
