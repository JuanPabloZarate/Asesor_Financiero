import type { ChatNode, ChatOption, FinancialNewsItem, Product } from '@/types';

export const EXPRESS_PRODUCT_ID = 'diagnostico-express-cuota';
export const EXPRESS_PRODUCT_SLUG = 'diagnostico-express-cuota';

export const FINANCIAL_NEWS_BOLIVIA: FinancialNewsItem[] = [
  {
    title: 'ASFI aclara prohibición de alzas unilaterales en créditos vigentes (DS 5776 / Ley 393)',
    summary:
      'La ASFI enfatizó que los nuevos techos de tasa aplican solo a operaciones nuevas; los créditos suscritos con anterioridad mantienen inalterables sus tasas y condiciones originales.',
    impact:
      'Si tu crédito vigente sufrió un alza fuera de contrato, puedes exigir corrección inmediata en el Punto de Reclamo (PR) y ante ASFI.',
    dateLabel: 'Aviso ASFI · Normativa vigente',
  },
  {
    title: 'Diferimientos y reprogramación sin multas ni capitalización (Ley 1670 / DS 5503-5630)',
    summary:
      'La normativa de alivio financiero prohíbe a las entidades cobrar multas, penalidades o capitalizar intereses diferidos al reestructurar planes de pago.',
    impact:
      'Si tu cuota subió tras un diferimiento o ajuste de seguro, es sujeto a reclamación formal ingresando tu PR.',
    dateLabel: 'ASFI · Alivio al Prestatario',
  },
  {
    title: 'Cálculo mensual de la TRe (BCB) y obligación de notificación previa (RNSF ASFI)',
    summary:
      'Bajo la Ley N° 393 y disposiciones del BCB, la TRe refleja el costo promedio mensual de los depósitos. En créditos a tasa variable (TRe + Spread), todo ajuste debe ser simétrico y notificado.',
    impact:
      'Permite auditar si el banco aplicó correctamente la TRe oficial del BCB o si corresponde reclamo por falta de información.',
    dateLabel: 'BCB / ASFI · Tasa de Referencia',
  },
];

export const EXPRESS_PRODUCT: Product = {
  id: EXPRESS_PRODUCT_ID,
  slug: EXPRESS_PRODUCT_SLUG,
  name: 'Diagnóstico Express de Cuota',
  subtitle:
    'Escaneo de tu plan de pagos y pagos iniciales con experto + ruta para bajar tu cuota, reprogramar o reclamar ante ASFI en <24h',
  price_bs: 49,
  original_price_bs: 90,
  delivery_time: 'Menos de 24 horas hábiles directo a tu WhatsApp',
  guarantee:
    'Garantía 100% transparente: si tu crédito no tiene margen de ahorro ni base reclamable, te devolvemos tus Bs. 49.',
  qr_image_url: '/qr-pago.png',
  active: true,
  knowledge_base: {
    summary:
      'Por Bs. 49 auditamos tu crédito en <24h en 3 frentes: 1) Revisión de seguro de desgravamen que no cumple y seguros adicionales opcionales que ya puedes dejar de pagar, 2) Nota formal de verificación de cuota para Punto de Reclamo (PRM) del banco y escalamiento a ASFI, y 3) Mapa de bancos que pueden comprar tu deuda con mejor tasa. Solo necesitas enviar tu Plan de Pagos y último comprobante de cuota.',
    benefits: [
      'Auditoría de seguros: detectamos pagos de seguro de desgravamen que no cumple y seguros adicionales opcionales que ya puedes dar de baja.',
      'Nota formal lista para presentar en el Punto de Reclamo (PRM) de tu banco y escalamiento a ASFI para verificación de cuota.',
      'Mapa de bancos para compra de deuda: identificamos qué bancos pueden comprar tu deuda con una mejor tasa.',
      'Entrega en <24h con tu informe + plantillas; si luego quieres que nosotros hagamos la gestión completa, tienes el acompañamiento opcional por Bs. 250.',
    ],
    includes: [
      'Revisión de tu Plan de Pagos actual y último comprobante de cuota',
      'Auditoría de seguro de desgravamen y seguros adicionales opcionales',
      'Nota técnica lista para Punto de Reclamo (PRM) y escalamiento ante ASFI',
      'Lista de bancos candidatos para compra de deuda con mejor tasa',
    ],
    deliveryTime: 'Menos de 24 horas hábiles (lunes a sábado)',
    guarantee:
      'Si tras escanear tu plan de pagos confirmamos que tu cuota está 100% correcta y sin margen de mejora, te devolvemos los Bs. 49 íntegros.',
    asfiContext: [
      'La Recopilación de Normas para Servicios Financieros (RNSF) de ASFI protege el derecho del consumidor financiero a recibir información clara, veraz y desglosada sobre tasas, TRE y seguros.',
      'Cualquier modificación en primas de seguro (desgravamen, cesantía, todo riesgo) o comisiones debe estar respaldada contractualmente y comunicada oportunamente.',
      'Todas las entidades reguladas en Bolivia cuentan con un Punto de Reclamo (PRM) obligatorio con plazos definidos; ante falta de respuesta o negativa sin sustento, procede el escalamiento a la Defensoría del Consumidor Financiero de ASFI.',
      'Siempre es posible evaluar una reprogramación para bajar la cuota mensual o verificar si la transición a tasa variable (tasa base + TRE) fue aplicada conforme a contrato.',
    ],
    commonObjections: {
      desconfianza_qr:
        'Totalmente seguro. Al confirmar se genera tu código único ORD-XXXX, validamos tu transferencia QR en minutos y te respaldamos con garantía de devolución del 100% si no encontramos margen de mejora.',
      banco_no_hace_caso:
        'Por normativa ASFI, todo banco debe registrar y responder tu reclamo en su Punto de Reclamo (PRM) con código de seguimiento. Con nuestro escaneo de plan de pagos llevas el sustento técnico para exigir respuesta, escalar a ASFI o negociar una reprogramación.',
      cuanto_bajo_cuota:
        'Depende de tu tasa, seguros y plazo, pero al detectar cobros por TRE, seguros mal aplicados o estructurar una reprogramación se logran reducciones reales del 8% al 25% mensual. En tu Diagnóstico Express calculamos tu cifra exacta en Bs.',
      precio:
        'Bs. 49 es un pago único simbólico —menos que una sola diferencia mensual de tu cuota— e incluye: auditoría de seguro de desgravamen y seguros opcionales, nota de verificación para PRM/ASFI y opciones de bancos para compra de deuda. Solo envías tu Plan de Pagos y último comprobante.',
      tiempo_respuesta:
        'Recibes tu informe personalizado en menos de 24 horas hábiles directo en tu WhatsApp, listo para presentarlo en tu banco.',
    },
    upsell: {
      name: 'Asesoría Completa + Acompañamiento PRM / ASFI',
      price_bs: 250,
      description:
        'Si tu Diagnóstico Express confirma margen alto de reclamo o reprogramación, puedes optar por nuestro acompañamiento integral 1 a 1.',
      benefits: [
        'Redacción personalizada de carta formal para Punto de Reclamo (PRM) o ASFI',
        'Revisión integral de contrato, adendas y pólizas de seguro',
        'Estrategia de negociación para reprogramación para bajar tu cuota o compra de deuda',
        'Seguimiento directo por WhatsApp hasta recibir respuesta formal del banco',
      ],
    },
  },
};

export const COURSE_PRODUCT_ID = 'curso-seguridad-bancaria';
export const COURSE_PRODUCT_SLUG = 'curso-seguridad-bancaria';
export const COURSE_TOTAL_CUPOS = 50;

export const COURSE_PRODUCT: Product = {
  id: COURSE_PRODUCT_ID,
  slug: COURSE_PRODUCT_SLUG,
  name: 'Curso en Vivo 3 Horas: Vulnerabilidades, Intermitencia y Fraudes Bancarios (Diciembre 2026)',
  subtitle:
    'Aprende en vivo a detectar vulnerabilidades en tu celular, actuar ante intermitencias bancarias y presentar reclamos formales ante tu Banco y ASFI',
  price_bs: 89,
  original_price_bs: 89,
  delivery_time: 'Viernes 18 de diciembre, 7:00 PM (3 horas en vivo)',
  guarantee:
    '1.º inscrito GRATIS (Bs 0), puestos 2 al 6 con 50% desc. (Bs 44.50), resto Bs 89.- (máx. 50 cupos)',
  qr_image_url: '/qr-pago.png',
  active: true,
  knowledge_base: {
    summary:
      'Curso práctico en vivo de 3 horas (Viernes 18 de diciembre, 7:00 PM hora Bolivia) para proteger tu dinero ante la ola de fraudes e intermitencias bancarias de diciembre 2026. Incluye: identificación de vulnerabilidades en tu celular y apps bancarias, protocolo ante débitos duplicados o transferencias retenidas, y redacción de reclamo formal ante el Punto de Reclamo (PRM) y ASFI. Cupos escalonados: 1.º inscrito GRATIS (Bs 0), puestos 2 al 6 con 50% de descuento (Bs 44.50) y cupos regulares Bs 89.- (máximo 50 cupos).',
    benefits: [
      'Módulo 1: Identificación de vulnerabilidades en tu celular, apps de acceso remoto, APKs externos y permisos críticos de SMS/Accesibilidad.',
      'Módulo 2: Protocolo de acción inmediata ante intermitencias bancarias, transferencias retenidas y débitos duplicados en fechas pico.',
      'Módulo 3: Ruta técnica y estructura de reclamo formal ante el Punto de Reclamo (PRM) de tu banco y escalamiento a la ASFI.',
      'Beneficio por orden de inscripción: 1.º cupo GRATIS (Bs 0), puestos 2 al 6 al 50% (Bs 44.50) y resto Bs 89.- (máx. 50 participantes).',
    ],
    includes: [
      '3 horas de clase en vivo (Viernes 18 de diciembre, 7:00 PM hora Bolivia)',
      'Checklist de blindaje móvil y preservación de evidencia digital',
      'Plantilla de reclamo formal para Punto de Reclamo (PRM) y ASFI',
      'Sesión de preguntas y respuestas en vivo sobre casos reales en Bolivia',
    ],
    deliveryTime: 'Viernes 18 de diciembre, 7:00 PM (3 horas en vivo)',
    guarantee:
      '1.º inscrito GRATIS (Bs 0), puestos 2 al 6 con 50% desc. (Bs 44.50), resto Bs 89.- (máx. 50 cupos)',
    asfiContext: [
      'La Recopilación de Normas para Servicios Financieros (RNSF) de ASFI obliga a los bancos a mantener canales de bloqueo inmediato y un Punto de Reclamo (PRM) con código de seguimiento.',
      'Ante débitos no reconocidos o fallas por intermitencia en banca móvil/QR, preservar capturas, extractos y comprobantes es clave para exigir restitución.',
      'Si el banco no responde o rechaza sin sustento técnico, procede el escalamiento ante la Defensoría del Consumidor Financiero de ASFI.',
    ],
    commonObjections: {
      piden_claves:
        'Nunca. Jamás te pediremos contraseñas, PINs, códigos SMS/OTP ni tokens bancarios.',
      precio:
        'El 1.º inscrito entra GRATIS (Bs 0), los puestos 2 al 6 pagan Bs 44.50 (50% OFF) y los demás cupos regulares Bs 89.- hasta completar 50 lugares.',
      horario:
        'La sesión en vivo es el Viernes 18 de diciembre a las 7:00 PM (hora Bolivia, 3 horas).',
    },
  },
};

export const COMPLETE_ADVISORY_PRODUCT_ID = 'asesoria-completa-asfi';
export const COMPLETE_ADVISORY_PRODUCT_SLUG = 'asesoria-completa-asfi';
export const COMPLETE_ADVISORY_TOTAL_CUPOS = 20;

export const COMPLETE_ADVISORY_PRODUCT: Product = {
  id: COMPLETE_ADVISORY_PRODUCT_ID,
  slug: COMPLETE_ADVISORY_PRODUCT_SLUG,
  name: 'Servicio de Asesoría Completa 1 a 1: Defensa Banco y ASFI',
  subtitle:
    'Revisión prioritaria 1 a 1 de tu caso + acceso incluido al Curso en Vivo de 3 Horas + redacción de reclamo formal Banco y ASFI',
  price_bs: 189,
  delivery_time: 'Revisión prioritaria 1 a 1 + acceso incluido al Curso de 3 Horas',
  guarantee:
    'Análisis completo de tu caso, estrategia de resguardo y redacción de reclamo formal ante Banco y ASFI',
  qr_image_url: '/qr-pago.png',
  active: true,
  knowledge_base: {
    summary:
      'Por Bs. 189 accedes a nuestro Servicio de Asesoría Completa 1 a 1 para analizar tu caso particular ante tu banco en Bolivia, diseñar tu estrategia de resguardo de fondos, redactar tu reclamo formal para el Punto de Reclamo (PRM) y escalamiento ante la ASFI, e incluye acceso completo al Curso en Vivo de 3 Horas del Viernes 18 de diciembre.',
    benefits: [
      'Revisión prioritaria 1 a 1 de tu situación bancaria, movimientos observados o vulnerabilidad detectada.',
      'Acceso incluido al Curso en Vivo de 3 Horas (Viernes 18 de diciembre, 7:00 PM).',
      'Estrategia personalizada de resguardo y diversificación de fondos en entidades reguladas por ASFI.',
      'Redacción de carta/reclamo formal listo para presentar en el Punto de Reclamo (PRM) de tu banco y ante la ASFI.',
    ],
    includes: [
      'Sesión/revisión prioritaria 1 a 1 de tu caso específico',
      'Acceso incluido al Curso en Vivo de 3 Horas (Viernes 18/12, 7:00 PM)',
      'Redacción personalizada de reclamo formal ante Banco (PRM) y ASFI',
      'Plan de resguardo y blindaje de cuentas sin pedir contraseñas ni PINs',
    ],
    deliveryTime: 'Revisión prioritaria 1 a 1 + acceso incluido al Curso de 3 Horas',
    guarantee:
      'Análisis completo de tu caso, estrategia de resguardo y redacción de reclamo formal ante Banco y ASFI',
    asfiContext: [
      'Todo consumidor financiero en Bolivia tiene derecho a presentar reclamo formal documentado en el Punto de Reclamo (PRM) de su entidad.',
      'Una redacción técnica con respaldo normativo RNSF/ASFI acelera la atención y prepara el expediente para escalamiento ante la Defensoría del Consumidor Financiero de ASFI.',
    ],
    commonObjections: {
      piden_claves:
        'Nunca solicitamos contraseñas, PINs, códigos OTP ni acceso remoto a tu dispositivo.',
      incluye_curso:
        'Sí, la Asesoría Completa 1 a 1 de Bs. 189 incluye automáticamente tu acceso al Curso en Vivo de 3 Horas.',
    },
  },
};

export const SECURITY_PRODUCT_ID = 'asesoria-seguridad-asfi';
export const SECURITY_PRODUCT_SLUG = 'asesoria-seguridad-asfi';
export const SECURITY_TOTAL_CUPOS = 50;

export const SECURITY_PRODUCT: Product = {
  id: SECURITY_PRODUCT_ID,
  slug: SECURITY_PRODUCT_SLUG,
  name: 'Asesoría Personalizada: Seguridad Bancaria y Defensa ASFI',
  subtitle:
    'Blindaje de tu celular, resguardo de fondos y ruta técnica de reclamo formal ante tu banco y la ASFI en Bolivia',
  price_bs: 89,
  original_price_bs: 160,
  delivery_time: 'Atención prioritaria en el día (cupos limitados: 50)',
  guarantee:
    'Revisión técnica de tu caso ante tu banco y guía de reclamo formal ante la ASFI',
  qr_image_url: '/qr-pago.png',
  active: true,
  knowledge_base: {
    summary:
      'Por Bs. 89 realizamos una revisión técnica personalizada 1 a 1 para proteger tu dinero en bancos de Bolivia ante apps maliciosas, accesos remotos (AnyDesk/TeamViewer), enlaces de phishing o filtración de datos. Incluye protocolo de contención inmediata sin pedirte contraseñas ni códigos, plan de resguardo o diversificación de fondos en entidades reguladas por ASFI y guía técnica de reclamo formal ante el Punto de Reclamo (PRM) de tu banco y escalamiento a ASFI.',
    benefits: [
      'Auditoría guiada de seguridad móvil: detección de apps remotas, APKs externos, apps de préstamos abusivos y permisos críticos de SMS o Accesibilidad sin pedir contraseñas ni PINs.',
      'Protocolo de contención ante filtración de datos, llamadas falsas (vishing) o mensajes/enlaces fraudulentos (smishing/phishing) que suplantan a bancos en Bolivia.',
      'Estrategia práctica de resguardo de fondos y criterios de diversificación en entidades financieras reguladas por la ASFI.',
      'Guía paso a paso y estructura técnica para presentar reclamo formal en el Punto de Reclamo (PRM) de tu banco y escalar a la Defensoría del Consumidor Financiero de ASFI.',
    ],
    includes: [
      'Checklist técnico de limpieza y revocación de permisos riesgosos en Android/iOS (sin acceso remoto ni claves)',
      'Plan de acción de resguardo inmediato de cuentas, tarjetas y banca móvil en tu banco',
      'Modelo y guía de reclamo formal para Punto de Reclamo (PRM) y escalamiento ante ASFI',
      'Atención prioritaria por WhatsApp en el día (limitado a 50 cupos)',
    ],
    deliveryTime: 'Atención prioritaria en el día (lunes a sábado, sujeto a 50 cupos)',
    guarantee:
      'Revisión técnica de tu caso ante tu banco y guía de reclamo formal ante la ASFI, con acompañamiento claro y sin solicitar nunca contraseñas, PINs ni códigos SMS.',
    asfiContext: [
      'La Recopilación de Normas para Servicios Financieros (RNSF) de ASFI establece que las entidades de intermediación financiera deben contar con controles de seguridad, canales de bloqueo inmediato y un Punto de Reclamo (PRM) obligatorio.',
      'Ante débitos, transferencias o consumos no reconocidos, el consumidor financiero en Bolivia tiene derecho a ingresar un reclamo formal en el PRM exigiendo código de registro y respuesta fundamentada dentro de los plazos normativos.',
      'Si el banco rechaza el reclamo sin demostrar debida diligencia o vulneración atribuible al usuario, corresponde el escalamiento formal ante la Defensoría del Consumidor Financiero de ASFI con respaldo documental.',
      'Para resguardar ahorros, es recomendable operar únicamente con entidades supervisadas por ASFI, separar la cuenta de uso diario de la cuenta de ahorro principal y evitar banca móvil en dispositivos con apps de acceso remoto o APKs externos.',
    ],
    commonObjections: {
      piden_claves:
        'Nunca. Jamás te pediremos contraseñas, PINs, códigos SMS/OTP, tokens ni números completos de tarjeta. Toda la revisión es guiada con pasos verificables por ti mismo.',
      ya_me_robaron:
        'Si ya notaste movimientos desconocidos, el tiempo es crítico: te guiamos de inmediato para bloquear canales, preservar evidencia (capturas, extractos, SMS), ingresar el reclamo formal en el PRM del banco y preparar el escalamiento a ASFI.',
      precio:
        'Bs. 89 es un pago único por revisión personalizada en el día con cupos limitados (50), mucho menor al riesgo de perder fondos por una app maliciosa o un reclamo mal planteado sin respaldo técnico.',
      tiempo_respuesta:
        'Te atendemos de forma prioritaria en el mismo día hábil tras validar tu pago QR.',
    },
  },
};

export const PRODUCTS_CATALOG: Product[] = [
  EXPRESS_PRODUCT,
  COURSE_PRODUCT,
  COMPLETE_ADVISORY_PRODUCT,
  SECURITY_PRODUCT,
];

export function getProductBySlug(slug?: string | null): Product {
  const normalized = (slug ?? '').trim().toLowerCase();
  return (
    PRODUCTS_CATALOG.find(
      (p) => p.slug.toLowerCase() === normalized || p.id.toLowerCase() === normalized
    ) ?? EXPRESS_PRODUCT
  );
}

export const BOLIVIA_BANKS: string[] = [
  'Banco Unión',
  'Banco Nacional de Bolivia (BNB)',
  'Banco Mercantil Santa Cruz (BMSC)',
  'Banco Bisa',
  'Banco Económico',
  'Banco Ganadero',
  'BancoSol',
  'Banco FIE',
  'Banco Prodem',
  'Cooperativa / IFD / Otro',
];

export interface PlaybookNodeConfig {
  node: ChatNode;
  name: string;
  goal: string;
  defaultMessage: string;
  defaultOptions: ChatOption[];
}

export const PLAYBOOK_NODES: Record<ChatNode, PlaybookNodeConfig> = {
  1: {
    node: 1,
    name: 'Gancho / Bienvenida',
    goal: 'Captar atención en <3s y segmentar intención con 1 toque.',
    defaultMessage:
      '¡Hola! 👋 Si subió la cuota de tu crédito en Bolivia, un experto escanea tu plan de pagos y pagos iniciales para bajar tu cuota (reprogramación o reclamo ASFI) + verifica tu seguro. ¿Qué prefieres hacer?',
    defaultOptions: [
      { label: 'Quiero mi Diagnóstico Express (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cómo revisan mi plan de pagos y seguro?', intent: 'resolve_doubt', next_node: 2 },
      { label: '¿Cuánto puedo bajar mi cuota?', intent: 'resolve_doubt', next_node: 3 },
    ],
  },
  2: {
    node: 2,
    name: 'Calificación Express',
    goal: 'Conectar el problema del crédito con su necesidad real en 1 turno.',
    defaultMessage:
      'Escaneamos tu plan de pagos y pagos iniciales para detectar alzas por TRE, comisiones o seguros, evaluar reprogramación para bajar cuota o reclamo ASFI, y verificar cómo te cubre tu seguro. ¿Qué buscas priorizar?',
    defaultOptions: [
      { label: 'Pedir Diagnóstico Express ahora (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: 'Bajar mi cuota / Reprogramación', intent: 'resolve_doubt', next_node: 3 },
      { label: 'Reclamo ante el banco / ASFI', intent: 'resolve_doubt', next_node: 3 },
    ],
  },
  3: {
    node: 3,
    name: 'Propuesta y Objeciones',
    goal: 'Resolver fricción con dato exacto + garantía y empujar cierre QR.',
    defaultMessage:
      'Por Bs. 49 (garantía 100%) escaneamos tu plan de pagos y pagos iniciales en <24h, te damos la ruta para bajar tu cuota o reclamar ante ASFI y verificamos la cobertura de tu seguro. ¿Generamos tu QR?',
    defaultOptions: [
      { label: 'Sí, pásame el QR (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Y si el banco no me hace caso?', intent: 'objection', next_node: 3 },
      { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
    ],
  },
  4: {
    node: 4,
    name: 'Cierre y Cobro QR',
    goal: 'Capturar datos mínimos, banco, caso y plan de pagos, y mostrar QR.',
    defaultMessage:
      '¡Excelente decisión! Completa tus datos rápidos, selecciona tu banco y, si lo tienes a mano, sube tu plan de pagos para generar tu QR de Bs. 49.',
    defaultOptions: [
      { label: 'Ya tengo mis datos listos para el QR', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
      { label: 'Prefiero hablar por WhatsApp primero', intent: 'whatsapp_rescue', next_node: 6 },
    ],
  },
  5: {
    node: 5,
    name: 'Validación y Post-venta',
    goal: 'Dar tranquilidad inmediata tras el pago y preparar entrega.',
    defaultMessage:
      '¡Recibido! Tu orden está en validación. Verificaremos todos los puntos y cambios correspondientes a la normativa legal, ASFI y de tu banco (plan de pagos, seguro y reprogramación).',
    defaultOptions: [
      { label: '¿Qué documento debo tener a mano?', intent: 'resolve_doubt', next_node: 5 },
      { label: 'Ver Asesoría Completa (upsell)', intent: 'upsell_inquiry', next_node: 5 },
    ],
  },
  6: {
    node: 6,
    name: 'Rescate / Abandono',
    goal: 'Recuperar la venta o capturar WhatsApp y motivo real.',
    defaultMessage:
      'Entiendo tus dudas. Si prefieres, déjanos tu WhatsApp o dime qué te frena del Diagnóstico Express (Bs. 49) para ayudarte sin compromiso.',
    defaultOptions: [
      { label: 'Sí, quiero intentar con el QR (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cuánto demora el informe?', intent: 'resolve_doubt', next_node: 3 },
      { label: 'Prefiero contacto por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
    ],
  },
};

export interface CachedQuickReply {
  keywords: string[];
  message: string;
  options: ChatOption[];
  next_node: ChatNode;
}

/**
 * Respuestas cacheadas ($0 tokens) para chips frecuentes bajo Regla A-R-P (<=45 palabras).
 */
export const CACHED_QUICK_REPLIES: Record<string, CachedQuickReply> = {
  como_funciona: {
    keywords: ['como funciona', 'como revisan', 'por que sube', 'sube la cuota', 'que revisan'],
    message:
      'Un experto escanea tu plan de pagos y pagos iniciales para detectar alzas por TRE, seguros o comisiones. Recibes en <24h opciones para bajar tu cuota, reclamo ASFI y PLUS: Verificamos la cobertura de tu seguro por Bs. 49. ¿Empezamos?',
    options: [
      { label: 'Sí, quiero el Diagnóstico (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cuánto puedo bajar mi cuota?', intent: 'resolve_doubt', next_node: 3 },
      { label: '¿Y si el banco no me hace caso?', intent: 'objection', next_node: 3 },
    ],
    next_node: 2,
  },
  cuanto_bajar: {
    keywords: ['cuanto puedo bajar', 'cuanto ahorro', 'cuanto baja', 'bajar mi cuota', 'reprogramacion'],
    message:
      'Según tu tasa, seguros y plazo, entre ajustes por TRE/seguros y reprogramación suele lograrse un alivio de 8% a 25% mensual. Por Bs. 49 escaneamos tu plan de pagos en 24h con garantía 100%. ¿Generamos tu QR?',
    options: [
      { label: 'Sí, pásame el QR (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Qué necesito enviar después?', intent: 'resolve_doubt', next_node: 3 },
      { label: '¿Y si no hay margen de ahorro?', intent: 'objection', next_node: 3 },
    ],
    next_node: 3,
  },
  desconfianza_qr: {
    keywords: ['seguro pagar', 'confiar', 'qr', 'estafa', 'desconfianza'],
    message:
      'Totalmente seguro. Al confirmar emitimos tu código único ORD-XXXX, validamos tu pago en minutos y te respaldamos con garantía: si no hallamos margen de mejora, te devolvemos tus Bs. 49. ¿Te muestro el QR?',
    options: [
      { label: 'Sí, generar mi QR ahora', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cuánto tarda el informe?', intent: 'resolve_doubt', next_node: 3 },
      { label: 'Prefiero hablar por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
    ],
    next_node: 3,
  },
  banco_no_hace_caso: {
    keywords: ['no me hace caso', 'banco no', 'asfi', 'prm', 'reclamo'],
    message:
      'Por norma ASFI, todo banco debe responder tu reclamo en su Punto de Reclamo (PRM) con código oficial. Con el escaneo de tu plan de pagos llevas sustento técnico para exigir respuesta, escalar a ASFI o reprogramar. ¿Lo activamos?',
    options: [
      { label: 'Sí, quiero mi Diagnóstico (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: 'Ver Asesoría Completa (acompañamiento)', intent: 'upsell_inquiry', next_node: 3 },
      { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
    ],
    next_node: 3,
  },
  precio_objecion: {
    keywords: ['caro', 'por que 45', 'precio', 'gratis', 'descuento'],
    message:
      'Bs. 49 es un pago único simbólico —menor a una sola diferencia mensual— que incluye escaneo de tu plan de pagos y pagos iniciales, ruta de reprogramación/ASFI y el PLUS: Verificamos la cobertura de tu seguro. Garantía 100%. ¿Lo pedimos?',
    options: [
      { label: 'Sí, pásame el QR (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Qué incluye exactamente?', intent: 'resolve_doubt', next_node: 3 },
      { label: 'Prefiero contacto por WhatsApp', intent: 'whatsapp_rescue', next_node: 6 },
    ],
    next_node: 3,
  },
  documentos_necesarios: {
    keywords: ['documento', 'enviar despues', 'que necesito', 'requisitos', 'plan de pagos', 'scan', 'escaneo'],
    message:
      'Solo necesitas foto o PDF de tu plan de pagos y pagos iniciales (y tu póliza/aviso si lo tienes). Con eso escaneamos tu caso, evaluamos reprogramación/ASFI y verificamos cómo te cubre tu seguro en <24h. ¿Generamos tu QR?',
    options: [
      { label: 'Sí, generar QR ahora', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cuánto demora el informe?', intent: 'resolve_doubt', next_node: 3 },
      { label: '¿Es seguro pagar por QR?', intent: 'objection', next_node: 3 },
    ],
    next_node: 3,
  },
  tiempo_entrega: {
    keywords: ['cuanto tarda', 'demora', 'tiempo', 'cuando llega'],
    message:
      'Entregamos tu Diagnóstico Express en menos de 24 horas hábiles directo a tu WhatsApp, con el escaneo de tu plan de pagos, verificación de cobertura de tu seguro y pasos listos para actuar. ¿Te genero el QR de Bs. 49?',
    options: [
      { label: 'Sí, pásame el QR ahora', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Qué documentos envío?', intent: 'resolve_doubt', next_node: 3 },
      { label: '¿Y si no hay margen de ahorro?', intent: 'objection', next_node: 3 },
    ],
    next_node: 3,
  },
  upsell_asesoria: {
    keywords: ['asesoria completa', 'acompanamiento', 'carta', 'upsell'],
    message:
      'La Asesoría Completa (Bs. 250) incluye redacción de carta PRM/ASFI, revisión total de contrato y seguimiento 1 a 1. Recomendamos iniciar con el Diagnóstico Express (Bs. 49) para escanear primero tu plan de pagos. ¿Empezamos?',
    options: [
      { label: 'Empezar con Diagnóstico (Bs. 49)', intent: 'fast_track_buy', next_node: 4 },
      { label: '¿Cuánto puedo bajar mi cuota?', intent: 'resolve_doubt', next_node: 3 },
    ],
    next_node: 3,
  },
};

export const FAQ_ITEMS = [
  {
    question: '¿Por qué subió la cuota de mi crédito en Bolivia si yo tenía una cuota estable?',
    answer:
      'En muchos créditos en Bolivia, tras un periodo inicial de tasa fija se activa una tasa variable (Tasa Base + TRE), o se ajustan primas de seguro de desgravamen, cesantía o comisiones administrativas.',
  },
  {
    question: '¿Qué incluye el escaneo de mi plan de pagos y la verificación de mi seguro?',
    answer:
      'Un experto revisa tus pagos iniciales y tu plan de pagos actual para detectar diferencias de cálculo, evaluar una reprogramación para bajar tu cuota o un reclamo ante tu banco/ASFI, y además te explicamos de forma sencilla qué seguro estás pagando y cómo te cubre.',
  },
  {
    question: '¿Puedo reclamar ante mi banco o la ASFI si detectan un cobro indebido?',
    answer:
      'Sí. Toda entidad regulada en Bolivia tiene un Punto de Reclamo (PRM) obligatorio. Si tu plan de pagos o seguros muestran inconsistencias o falta de información clara, puedes presentar reclamo formal con respaldo técnico y escalar a la Defensoría del Consumidor Financiero de ASFI.',
  },
  {
    question: '¿Qué obtengo por los Bs. 49 del Diagnóstico Express?',
    answer:
      'En menos de 24 horas hábiles recibes un informe claro por WhatsApp con: la causa exacta del cambio de cuota, tu ahorro potencial mensual/anual, si te conviene reclamo PRM/ASFI o reprogramación, y la verificación sencilla de tu seguro. Incluye garantía 100% si no hay margen de mejora.',
  },
];
