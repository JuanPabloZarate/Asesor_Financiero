# Plan de Acción y Arquitectura: MVP Web de Venta Rápida con Agente de Ventas IA

## 1. Visión del Proyecto

Construir una plataforma web minimalista y de alta conversión enfocada en la **venta rápida de un producto específico**, cuyo núcleo diferenciador es un **Agente de Ventas IA** diseñado para:
1. **Vender rápido y sin fricción:** Guiar al cliente mediante flujos conversacionales inteligentes (nodos de respuesta + IA generativa) hasta el cierre y cobro en el menor número de pasos posible.
2. **Convertirse en la Base de Conocimiento del negocio:** Capturar, estructurar y analizar cada conversación para convertir la voz real del cliente en el motor principal para **crear mejores Ads** y **definir nuevos productos**.

---

## 2. Principios de Diseño del Producto

- **Fricción Cero para el Cliente:** El cliente entra, resuelve sus dudas en segundos dentro del chat y paga ahí mismo escaneando un **QR (Bolivia)** sin navegar por carritos ni pasarelas externas complejas.
- **Chat Híbrido (Nodos de Flujo + IA):** No dejar al LLM "alucinar" ni divagar. Usar **nodos de conversación estructurados** (Saludo/Gancho -> Calificación rápida -> Resolución de objeción -> Cierre/Cobro -> Confirmación) potenciados con IA para responder de forma natural, empática y persuasiva.
- **Data Flywheel (Conversación -> Ads -> Nuevos Productos):** Cada chat es un estudio de mercado en tiempo real. Antes de escalar pauta o inventar un segundo producto, la base de conversaciones dicta exactamente qué dolor atacar, qué palabras usar en los anuncios y qué otros productos piden los clientes.
- **Escalable por Diseño (Multi-producto y Asíncrono):** Aunque el MVP arranca con 1 producto, la arquitectura nace parametrizada por `product_id` (sin hardcodear textos ni QRs) y desacopla el chat en vivo del análisis pesado mediante procesos en segundo plano.

---

## 3. Arquitectura del Sistema

### 3.1. Diagrama General de Arquitectura

```
[ Cliente (Web / Móvil) ]
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│  1. FRONTEND EN EDGE / CDN (Web de Venta Rápida)            │
│  - Landing minimalista por slug de producto (cacheada)      │
│  - Widget de Chat IA con streaming (chips rápidos + texto)  │
│  - Checkout Express / Pago con QR (imagen QR + botón pago)  │
└────────┬───────────────────────────────────────────▲────────┘
         │ Mensajes / Comprobante (Rate-limited)     │ Respuestas (SSE) / Estado
         ▼                                           │
┌─────────────────────────────────────────────────────────────┐
│  2. BACKEND & ORQUESTADOR DE VENTAS (Stateless / Escalable) │
│  - Gestor de Nodos (Máquina de estados por product_id)      │
│  - Caché de respuestas rápidas ($0 tokens) + LLM Streaming  │
│  - Gestor de Cobro QR & Validación (Manual -> Automática)   │
└────────┬──────────────────────────────┬─────────────────────┘
         │ Persiste en DB               │ Eventos / Colas Async
         ▼                              ▼
┌─────────────────────────┐    ┌──────────────────────────────┐
│  3. BASE DE DATOS (SQL) │    │  4. VALIDACIÓN DE PAGO QR    │
│  - products             │    │  - Fase 1 (MVP): Panel Admin │
│  - chat_sessions        │    │    + alerta (validación min.)│
│  - chat_messages        │    │  - Fase 2: Worker auto       │
│  - chat_insights        │    │    (~10 min / API bancaria)  │
│  - qr_orders            │    └──────────────────────────────┘
└────────┬────────────────┘
         │ Worker asíncrono (al cerrar/inactivar chat)
         ▼
┌─────────────────────────────────────────────────────────────┐
│  5. CAPA DE INTELIGENCIA (Base de Conocimiento)             │
│  - Etiquetado automático de chats (objeción, intent, dolor) │
│  - Generador de Ángulos y Copys para Ads (por UTM/campaña)  │
│  - Radar de Demanda para Nuevos Productos                   │
└─────────────────────────────────────────────────────────────┘
```

### 3.2. Componentes Clave

1. **Frontend (Web de Venta Rápida):**
   - **Hero directo:** Foto/video corto del producto, beneficio principal, precio claro y CTA directo hacia el chat ("Pregunta o compra en 30 segundos").
   - **Chat de Venta:** Interfaz limpia tipo mensajería con **respuestas rápidas (chips/botones)** para acelerar la interacción y entrada de texto libre para preguntas específicas.
   - **Módulo de Cobro QR:** Tarjeta interactiva dentro del mismo flujo del chat que muestra el **código QR de pago**, el monto exacto en Bs., la referencia del pedido y la opción de confirmar/subir comprobante sin salir de la conversación.

2. **Orquestador de Conversación (Nodos + IA):**
   - **Base de Conocimiento del Producto (RAG ligero / Contexto estructurado):** Ficha técnica, beneficios, garantías, tiempos de envío, precios, promociones y respuestas a objeciones conocidas.
   - **Motor de Nodos (Flujo de Venta):** Controla en qué etapa está el cliente para mantener la conversación corta, efectiva y orientada al cierre.
   - **Guardrails de Respuesta:** Reglas estrictas para que la IA sea breve (máx. 2-3 líneas por mensaje), haga máximo 1 pregunta por turno y siempre ofrezca el siguiente paso claro.

3. **Módulo de Cobro QR y Respuesta Automática (Sin Pasarela Inicial):**
   - **Entrega del QR en el chat:** Al llegar al nodo de cierre, el agente muestra el QR con el monto exacto en Bs. y el código de pedido.
   - **Estado `esperando_validacion`:** El cliente realiza la transferencia desde su app bancaria en Bolivia y presiona *"Ya pagué"* (pudiendo adjuntar captura del comprobante). El agente responde de inmediato confirmando la recepción y avisando que el pago se validará en unos minutos.
   - **Validación en 2 etapas (Evolutiva):**
     - **Ahora (MVP - Manual):** Un panel simple / notificación (ej. Telegram/WhatsApp/Dashboard) permite al operador aprobar o rechazar el pago en minutos con 1 clic. Al aprobar, el sistema dispara automáticamente la respuesta de confirmación al cliente.
     - **Posterior (Automática ~10 min):** Se conecta un lector de notificaciones bancarias / conciliación automática o API QR bancaria que valida el abono en ~10 minutos sin intervención humana, manteniendo exactamente el mismo flujo para el cliente.

4. **Base de Datos de Chats y Sistema de Reconocimiento (Optimización):**
   *(Ver detalle completo del esquema y reglas de reconocimiento en la Sección 4).*
   - Cada conversación se identifica de forma única (`session_code`), se vincula al visitante (`anonymous_id`), al producto (`product_id`) y al anuncio de origen (`UTM`), y se etiqueta automáticamente en segundo plano para detectar objeciones, motivos de abandono, copys para Ads y demanda de nuevos productos.

### 3.3. Proceso Conversacional Dentro de la Arquitectura (Flujo End-to-End)

Cada interacción del cliente recorre este pipeline dentro de la arquitectura en **< 1.5 segundos**:

```
[1. INGRESO Y TRAZABILIDAD]
   Cliente llega desde Ad (UTM) o directo
   └─► Frontend recupera/crea `anonymous_id` + `chat_sessions` (`session_code`)
        │
        ▼
[2. ROUTER DE INTENCIÓN Y PERFIL] (Backend Orquestador)
   ├─► ¿Tocó Chip Rápido? ──► Respuesta cacheada ($0 tokens, 0 ms) + Avanza Nodo
   └─► ¿Escribió Texto Libre? ─► Detecta Perfil:
        ├─ Decidido (pide precio/comprar) ──► Salto Fast-Track a Nodo 4 (Cobro QR)
        ├─ Evaluador (duda puntual)       ──► Nodo 3 + `products.knowledge_base`
        └─ Escéptico (objeción)           ──► Protocolo Objeciones (máx. 2 intentos)
        │
        ▼
[3. MOTOR DE RESPUESTA A-R-P] (LLM JSON Estructurado + Streaming)
   └─► Acepta duda + Resuelve (≤45 palabras) + Genera **2-3 Opciones de Respuesta Persuasivas**
       (siempre incluye 1 botón de cierre directo al QR + 1-2 de avance/objeción)
   └─► Persiste mensaje + `options_shown` en `chat_messages` y actualiza `current_node`
        │
        ▼
[4. CIERRE Y COBRO QR] (Nodo 4 -> Nodo 5)
   └─► Captura mínima (Nombre, WhatsApp, Ciudad/Dirección)
   └─► Crea registro en `qr_orders` (`ORD-XXXX`, estado `pending`) + Muestra imagen QR
   └─► Cliente pulsa "Ya pagué" ──► Estado `awaiting_validation` + Respuesta inmediata
        │
        ▼
[5. VALIDACIÓN Y DATA FLYWHEEL] (Asíncrono / Background)
   ├─► Validación QR: Manual en panel (min.) / Auto (~10 min) ──► Confirma orden al cliente
   └─► Worker Post-Chat (al pagar o tras 15 min inactivo):
       └─► Analiza transcripción y llena `chat_insights` (objeciones, copys Ads, nuevos productos)
```

---

## 4. Base de Datos de Chats y Cómo Reconocerlos para Optimización

Para que los chats no sean solo texto suelto sino un **activo de datos optimizable**, el sistema usará una base relacional (**PostgreSQL / Supabase**) con 5 tablas centrales:

### 4.1. Esquema de Tablas

1. **`products` (Catálogo Parametrizado — Escalable a N productos)**
   - `id` (UUID, PK), `slug` (único, ej. `corrector-postura`), `name`, `price_bs`, `knowledge_base` (JSONB: beneficios, ficha técnica, envío, garantía, objeciones base), `qr_image_url`, `active` (boolean).
   - *Por qué escala:* Lanzar un segundo producto no requiere tocar código; solo se inserta un registro en `products` y la landing + el agente IA se adaptan automáticamente.

2. **`chat_sessions` (Cabecera y Trazabilidad de cada Conversación)**
   - `id` (UUID, PK), `session_code` (legible y único, ej. `CH-20261210-A4F9`).
   - `product_id` (FK -> `products`), `anonymous_id` (cookie/localStorage para reconocer si el visitante vuelve), `customer_name`, `customer_phone`.
   - **Atribución de Ads:** `utm_source`, `utm_campaign`, `utm_content` (permite saber qué anuncio exacto generó el chat).
   - **Estado del Embudo:** `current_node` (`1` a `6`), `status` (`exploring`, `objection`, `qr_sent`, `awaiting_validation`, `paid`, `abandoned`), `drop_off_node` (nodo exacto donde el cliente dejó de responder).
   - `created_at`, `updated_at`, `closed_at`.

3. **`chat_messages` (Historial Granular de Mensajes)**
   - `id` (UUID, PK), `session_id` (FK -> `chat_sessions`).
   - `role` (`user` | `assistant` | `system`), `content` (texto), `options_shown` (JSONB: botones persuasivos ofrecidos por la IA), `option_clicked` (texto/null: qué opción eligió el cliente), `node_at_time` (nodo en el que ocurrió el mensaje), `quick_reply_used` (boolean: si usó botón rápido o escribió), `tokens_used` (int), `latency_ms` (int), `created_at`.

4. **`chat_insights` (Reconocimiento y Etiquetado Automático por IA)**
   - `id` (UUID, PK), `session_id` (FK -> `chat_sessions`, único).
   - `intent_detected` (`compra_directa`, `duda_uso`, `comparacion`, `curioso`), `main_objection` (`precio`, `envio`, `desconfianza_qr`, `garantia`, `ninguna`, `otra`).
   - `pain_point_quote` (frase literal del cliente expresando su problema o deseo — insumo directo para Ads).
   - `requested_new_product` (texto/null: si preguntó por otro producto, variante o accesorio).
   - `sentiment` (`positivo`, `neutral`, `frustrado`), `analyzed_at`.

5. **`qr_orders` (Órdenes y Conciliación de Cobro QR)**
   - `id` (UUID, PK), `order_code` (único, ej. `ORD-8492`), `session_id` (FK), `product_id` (FK).
   - `amount_bs` (numeric — preparado para usar montos únicos con centavos diferenciadores si se requiere conciliar en volumen), `receipt_url` (comprobante opcional), `validation_mode` (`manual` | `auto`), `status` (`pending`, `approved`, `rejected`), `validated_by`, `validated_at`, `created_at`.

### 4.2. Cómo Reconocer y Clasificar los Chats para Optimizar

1. **Reconocimiento de Identidad y Recurrencia (`anonymous_id` + `session_code`):**
   - Si un visitante entra hoy por un Ad, pregunta el precio y se va, y vuelve mañana, el `anonymous_id` permite reconocerlo, evitar repetir todo desde cero y medir el ciclo real de decisión.
2. **Reconocimiento de Origen (Atribución `UTM` -> Conversión):**
   - Cruzar `utm_campaign` con `status = 'paid'` revela qué anuncio trae compradores reales y qué anuncio trae solo curiosos que preguntan y abandonan.
3. **Reconocimiento de Fricción por Nodo (`drop_off_node`):**
   - Permite diagnosticar con precisión quirúrgica dónde se cae la venta:
     - *Si abandonan en Nodo 2-3:* Falla la propuesta de valor o falta resolver una objeción en la ficha del producto.
     - *Si abandonan en Nodo 4 (Cobro QR):* Hay fricción o desconfianza en el pago QR (ej. mejorar texto de garantía o claridad de envío).
4. **Reconocimiento Semántico Automático (`chat_insights`):**
   - Cuando un chat pasa 15 minutos inactivo o termina en pago, un proceso en segundo plano lo analiza con IA y lo etiqueta automáticamente. Así puedes filtrar en segundos: *"Muéstrame todos los chats no pagados donde la objeción fue `envio`"* o *"Lista de frases literales de clientes que sí pagaron"*.

---

## 5. Escalabilidad y Optimización Técnica

Para soportar picos de tráfico por campañas de Ads sin degradar velocidad ni disparar costos:

- **Arquitectura Stateless y Edge-First:** El frontend se sirve cacheado desde CDN/Edge y el backend no guarda estado en memoria (todo vive en PostgreSQL), permitiendo escalar instancias horizontalmente sin perder sesiones activas.
- **Separación de Ruta Crítica vs. Procesos Asíncronos:**
  - *Ruta Crítica (tiempo real < 1.5s):* Solo valida el nodo, consulta caché o LLM con **streaming (SSE)** y guarda el mensaje.
  - *Ruta Asíncrona (colas / background):* El etiquetado en `chat_insights`, alertas de validación QR al operador, mensajes de rescate por abandono y reportes de Ads corren en segundo plano.
- **Optimización de Costos de Tokens (IA Híbrida):**
  - Las respuestas a botones rápidos (ej. *"¿Cómo funciona?"*, *"Precio y envío"*) se sirven desde respuestas pre-optimizadas/cacheadas (**0 ms, \$0 en tokens**).
  - El LLM (modelo rápido y económico) solo se invoca cuando el cliente escribe texto libre o plantea una objeción nueva.
  - Se aplica **Rate Limiting** por `anonymous_id` / IP para proteger el consumo de API ante tráfico masivo o bots.
- **Escalabilidad en Validación QR (De Manual a Automática):**
  - Cada orden nace con `order_code` único y estado desacoplado (`pending` -> `approved`). Hoy un humano aprueba en el panel; mañana un worker lee notificaciones bancarias o API QR y actualiza exactamente la misma tabla `qr_orders` en ~10 minutos sin cambiar el frontend ni el flujo del chat.

---

## 6. Ingeniería Conversacional: Flujos y Nodos para Compra Rápida

El agente no "conversa por conversar"; opera como un **closer consultivo de alta velocidad** diseñado para llevar al cliente de la duda al pago QR en **3 a 5 turnos** (menos de 90 segundos).

### 6.1. Reglas de Oro del Agente (System Prompt & UX)
1. **Regla A-R-P (Acepta → Resuelve → Propón):** Cada mensaje valida brevemente lo que dijo el cliente, responde con el dato exacto + beneficio (máx. **35-45 palabras**) y cierra con **1 sola pregunta binaria o botones rápidos**.
2. **Atajo "Fast-Track" (Cero burocracia):** Si en cualquier momento el cliente pide precio, envío o dice *"quiero comprar"*, el agente **salta los nodos intermedios** y va directo a oferta + captura mínima + QR.
3. **Captura Mínima de Datos:** Solo se piden 3 datos para despachar: **Nombre, WhatsApp y Ciudad/Dirección**. Nunca formularios largos ni registro de cuenta.
4. **Cero Callejones Sin Salida (Opciones de Respuesta Obligatorias):** Ningún mensaje de la IA termina en texto plano; **cada respuesta entrega 2 a 3 botones de opción persuasivos** orientados a convencer y empujar la compra, para que el cliente decida con 1 toque sin esfuerzo.
5. **Regla de Seguridad (Anti-alucinación):** El agente solo afirma precios, stock, tiempos de entrega y garantías que existan en `products.knowledge_base`.

### 6.2. Enrutamiento por Perfil de Comprador
- **Perfil 1 — Decidido (Fast-Track):** Pregunta precio o pide comprar → *Salta directo al Nodo 4 (Oferta + Datos mínimos + QR).*
- **Perfil 2 — Evaluador (Duda puntual):** Pregunta cómo funciona, talla/medida o envío a su ciudad → *Responde en Nodo 3 con dato + garantía + micro-cierre hacia QR.*
- **Perfil 3 — Escéptico (Objeción):** Dice *"está caro"*, *"¿y si no funciona?"* o *"¿es seguro pagar por QR?"* → *Activa protocolo de reencuadre (máx. 2 intentos) antes de pasar a Nodo 6 (Rescate).*

### 6.3. Máquina de Estados (Playbook de los 6 Nodos)

| Nodo | Trigger / Entrada | Objetivo | Guion / Acción del Agente + Chips | Transición / Fast-Track |
| :--- | :--- | :--- | :--- | :--- |
| **1. Gancho / Bienvenida** | Usuario abre el chat o toca CTA de la landing. | Captar atención en < 3 seg y segmentar intención con 1 toque. | *"¡Hola! 👋 ¿Te ayudo a resolver alguna duda sobre [Producto] o lo quieres pedir hoy?"*<br>**Chips:** `¿Cómo funciona?` \| `Precio y envío` \| `Quiero comprarlo ya` | Si toca `Quiero comprarlo ya` → **Salta a Nodo 4**. |
| **2. Calificación Express** | Toca `¿Cómo funciona?` o hace pregunta general. | Conectar el producto con su necesidad real en 1 turno. | Da el beneficio #1 en 1 frase + 1 pregunta rápida sobre su caso de uso.<br>**Chips:** `Uso personal` \| `Para regalo` \| `Ver precio y envío` | Si responde o toca `Ver precio y envío` → **Nodo 3 o 4**. |
| **3. Propuesta y Objeciones** | Pregunta precio, envío, uso o plantea una objeción. | Eliminar la fricción principal y generar confianza inmediata. | Estructura **A-R-P**: resuelve la duda con dato exacto + incluye garantía/tiempo de entrega + pregunta de cierre suave: *"¿Te reservo 1 unidad con envío a tu ciudad?"*<br>**Chips:** `Sí, pásame el QR` \| `Tengo otra duda` | Si confirma → **Nodo 4**. Si repite 2+ objeciones sin avanzar → **Nodo 6**. |
| **4. Cierre y Cobro QR** | Cliente confirma intención de compra o usa Fast-Track. | Pedir datos mínimos y entregar el QR sin fricción. | **Paso 4A:** Pide en 1 mensaje: *Nombre, WhatsApp y Ciudad/Dirección* (si ya los dio, omite).<br>**Paso 4B:** Muestra tarjeta con resumen (Total en Bs. + `ORD-XXXX`), **imagen QR** y botón **`Ya pagué / Enviar comprobante`**. | Al presionar `Ya pagué` → **Nodo 5**. Si pasan X min sin acción → **Nodo 6**. |
| **5. Validación y Post-venta** | Cliente presiona `Ya pagué` (con o sin captura). | Dar tranquilidad inmediata y confirmar al aprobarse el QR. | **Inmediato:** *"¡Recibido! Tu pedido `ORD-XXXX` está en validación (toma unos minutos). Te avisamos por aquí y por WhatsApp apenas se confirme."*<br>**Al aprobar (Manual ahora / Auto ~10 min):** *"✅ ¡Pago confirmado! Tu pedido sale en camino..."* | `Cerrado (Ganado)` / Opcional: *Upsell o encuesta 1 clic*. |
| **6. Rescate / Abandono** | Inactividad tras QR (X min) o >2 objeciones sin cierre. | Recuperar la venta o capturar el motivo real para optimizar Ads/Producto. | *"¿Te quedó alguna duda con el QR o el envío? Si prefieres, déjame tu WhatsApp y un asesor te ayuda en 2 min."*<br>**Chips:** `Duda con el pago QR` \| `Prefiero WhatsApp` \| `Solo estaba mirando` | Si resuelve duda → **Nodo 4**. Si abandona → worker etiqueta `chat_insights`. |

### 6.4. Protocolo Experto de Objeciones Frecuentes (Mercado Bolivia)
- **"¿Es seguro pagar por QR antes de recibir?"** → *"Totalmente. Apenas envías tu QR se genera tu código de orden único `ORD-XXXX`, validamos tu pago en minutos y te enviamos confirmación por aquí y por WhatsApp con el seguimiento de tu despacho."*
- **"¿Tienen pago contra entrega?"** → Adaptable según operación: si no hay contra entrega, reencuadrar con *"Para despachar rápido y mantener el envío económico trabajamos con reserva vía QR; tu compra queda respaldada con código de orden y garantía de [X días]."*
- **"Está muy caro"** → Reencuadrar costo vs. beneficio/durabilidad o destacar envío incluido / pack de 2 unidades sin regalar descuentos en el primer turno.
- **"¿Llegan a [Departamento/Zona]?"** → Confirmar cobertura exacta, tiempo estimado (ej. 24-48h) y costo claro en Bs. para eliminar incertidumbre.

### 6.5. Configuración de la IA: Opciones de Respuesta Persuasivas (Structured Output)
Para garantizar que la IA **convenza y cierre** en cada turno (y nunca deje al cliente sin saber qué responder), el modelo responderá siempre bajo un **esquema JSON estricto** que el frontend renderiza como texto + botones clicables:

```json
{
  "message": "Sí, enviamos a Cochabamba en 24-48h y hoy el envío es gratis. Incluye garantía de cambio inmediato si llega con algún detalle. ¿Te reservo uno ahora?",
  "options": [
    { "label": "Sí, lo quiero — pásame el QR", "intent": "fast_track_buy" },
    { "label": "¿Cómo se usa exactamente?", "intent": "resolve_doubt" },
    { "label": "¿Tienen promo por 2 unidades?", "intent": "upsell_inquiry" }
  ],
  "next_node": 3
}
```

**Reglas obligatorias de las `options` generadas por la IA:**
1. **Siempre 2 a 3 opciones máximo** (evita parálisis de decisión en móvil).
2. **Opción #1 siempre orientada a la compra:** Debe existir al menos un botón de cierre directo (ej. *"Sí, lo quiero — pásame el QR"*, *"Reservar con envío hoy"*).
3. **Opciones #2 y #3 contextuales y persuasivas:** Anticipan la siguiente duda lógica o abren la puerta a un pack/beneficio (ej. *"¿Cuánto demora a mi ciudad?"*, *"Ver garantía y respaldo"*), nunca opciones genéricas o negativas como *"Salir"*.
4. **Medición de conversión por botón:** Al guardarse en `chat_messages.options_shown` y `option_clicked`, el sistema aprende qué textos de botones generan más pagos QR.

---

## 7. Proceso de Ejecución (Plan de Acción por Fases)

### Fase 1: Definición del Producto y Base de Conocimiento Inicial
- **Objetivo:** Tener claro qué se vende y cómo se defiende la venta.
- **Entregables:**
  - Selección del producto único ganador para el MVP.
  - Ficha de conocimiento del producto (beneficios, specs, precio, tiempos de entrega, política de garantía).
  - Lista inicial de 5 a 10 objeciones esperadas y sus respuestas ganadoras.
  - Definición de los textos base de los 6 nodos de conversación.

### Fase 2: Construcción del MVP Técnico (Web + Agente + Cobro)
- **Objetivo:** Poner en línea la web funcional capaz de conversar y cobrar de punta a punta.
- **Entregables:**
  - Landing page rápida y responsive centrada en el producto y el chat.
  - Backend orquestador con API del LLM, máquina de nodos y base de conocimiento inyectada.
  - Flujo de cobro con **QR (Bolivia)** sin pasarela: envío de QR, subida/aviso de comprobante y panel/alerta de validación manual en minutos (preparado para automatizar la conciliación a ~10 min en una siguiente iteración).
  - Base de datos registrando el 100% de las conversaciones, nodos alcanzados y conversiones.

### Fase 3: Validación con Tráfico Inicial y Alimentación de la Base de Conversaciones
- **Objetivo:** Obtener conversaciones reales lo antes posible para validar el flujo y recopilar datos.
- **Entregables:**
  - Pruebas internas de punta a punta (flujo feliz, objeciones, pago exitoso, pago fallido, abandono).
  - Lanzamiento con tráfico inicial (orgánico o pauta mínima de prueba).
  - Primer lote de conversaciones reales etiquetadas automáticamente por intención, objeción y resultado.

### Fase 4: Motor de Ads y Expansión a Nuevos Productos (Data Flywheel)
- **Objetivo:** Usar la base de conversaciones como ventaja competitiva para escalar ventas y catálogo.
- **Entregables:**
  - **Módulo de Insights para Ads:** Reporte automático (semanal o bajo demanda) que extrae las 5 dudas/dolores más repetidos y genera hooks, titulares y guiones para anuncios usando el lenguaje exacto de los clientes.
  - **Radar de Nuevos Productos:** Registro de peticiones recurrentes (*"¿tienen versión X?"*, *"¿venden el complemento Y?"*) para decidir con certeza cuál será el segundo producto a lanzar.
  - **Optimización continua del Agente:** Ajuste de nodos y prompts basado en los puntos donde más clientes abandonan el chat.

---

## 8. Métricas Clave de Éxito del MVP (KPIs)

- **Tasa de inicio de chat:** % de visitantes que interactúan con el agente.
- **Velocidad al QR:** Tiempo promedio y número de mensajes desde el saludo hasta entregar el QR de cobro.
- **Tasa de conversión del chat:** % de conversaciones que terminan en QR pagado y validado.
- **Tasa de resolución automática:** % de dudas resueltas sin intervención humana.
- **Insights accionables por cada 100 chats:** Cantidad de ángulos nuevos para Ads y oportunidades de producto detectadas.

---

## 9. Próximos Pasos Inmediatos

1. **Definir el stack tecnológico del MVP** (ej. Next.js / HTML+JS ligero en Edge para frontend, API stateless en Node.js/Python para orquestador, PostgreSQL/Supabase con el esquema de 5 tablas, y módulo QR + panel de validación manual).
2. **Completar la Ficha del Producto** (nombre, precio, oferta, envío, garantía y objeciones principales).
3. **Prototipar el flujo de los 6 nodos** y probar el prompt del Agente de Ventas antes de construir la interfaz final.
