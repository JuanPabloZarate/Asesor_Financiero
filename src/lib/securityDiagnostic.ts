import type {
  SecurityDiagnosticInput,
  SecurityDiagnosticResult,
} from '@/types';

/**
 * Evalúa el nivel de riesgo de seguridad bancaria móvil y exposición ante fraudes en Bolivia.
 * Lógica 100% determinística en español. No solicita contraseñas, PINs, tokens ni datos de tarjeta.
 */
export function evaluateSecurityDiagnostic(
  input: SecurityDiagnosticInput
): SecurityDiagnosticResult {
  const { step1, step2, step3 } = input;
  const bankName = step3.bankName.trim();
  const bankLabel = bankName ? bankName : 'tu banco';

  let rawScore = 0;

  // Paso 1: Dispositivo, apps y permisos críticos
  const step1Findings: string[] = [];
  if (step1.hasRemoteAccessApps) {
    rawScore += 25;
    step1Findings.push(
      'Riesgo crítico: presencia de apps de acceso remoto (ej. AnyDesk, TeamViewer o soporte remoto) que permiten a terceros ver o controlar tu banca móvil.'
    );
  }
  if (step1.hasSmsAccessibilityPermissions) {
    rawScore += 20;
    step1Findings.push(
      'Permisos sensibles activos: aplicaciones con acceso a SMS o Accesibilidad pueden interceptar códigos OTP/token y leer notificaciones bancarias.'
    );
  }
  if (step1.hasExternalApkOrLoanApps) {
    rawScore += 15;
    step1Findings.push(
      'Apps fuera de tienda oficial o de préstamos rápidos (APK): suelen incluir rastreadores, extracción de contactos o malware financiero.'
    );
  }
  if (step1.hasUnknownApps) {
    rawScore += 10;
    step1Findings.push(
      'Apps desconocidas o comportamiento anómalo en el teléfono: conviene revisar y desinstalar cualquier aplicación que no recuerdes haber autorizado.'
    );
  }
  if (step1Findings.length === 0) {
    step1Findings.push(
      'Sin señales críticas en el dispositivo: no reportaste apps remotas, APKs externos ni permisos de SMS/Accesibilidad sospechosos.'
    );
  }

  // Paso 2: Ingeniería social, phishing y compromiso de cuenta
  const step2Findings: string[] = [];
  if (step2.noticedUnknownMovementsOrAlerts) {
    rawScore += 25;
    step2Findings.push(
      'Alerta máxima: detectaste movimientos, débitos o notificaciones no reconocidos. Requiere bloqueo preventivo inmediato y registro en Punto de Reclamo (PRM).'
    );
  }
  if (step2.receivedSuspiciousBankCalls) {
    rawScore += 10;
    step2Findings.push(
      `Posible intento de vishing: llamadas sospechosas suplantando a ${bankLabel} o supuestos funcionarios para obtener códigos o validar operaciones.`
    );
  }
  if (step2.receivedPhishingLinks) {
    rawScore += 10;
    step2Findings.push(
      'Exposición a phishing/smishing: recepción de enlaces falsos por SMS, WhatsApp o correo que imitan portales bancarios en Bolivia.'
    );
  }
  if (step2.usesSamePasswordElsewhere) {
    rawScore += 10;
    step2Findings.push(
      'Reutilización de claves: usar la misma contraseña en otras plataformas aumenta el riesgo de acceso por filtración de datos.'
    );
  }
  if (step2Findings.length === 0) {
    step2Findings.push(
      'Sin incidentes activos reportados: no indicaste movimientos desconocidos, llamadas sospechosas ni enlaces de phishing.'
    );
  }

  if (step3.needsUrgentAction) {
    rawScore += 5;
  }

  const score = Math.min(100, Math.max(0, rawScore));

  let riskLevel: SecurityDiagnosticResult['riskLevel'] = 'bajo';
  let riskLabel =
    'Riesgo Bajo — Situación estable con medidas preventivas recomendadas';

  const hasCriticalCombination =
    step2.noticedUnknownMovementsOrAlerts ||
    (step1.hasRemoteAccessApps && step1.hasSmsAccessibilityPermissions);

  if (score >= 55 || hasCriticalCombination) {
    riskLevel = 'alto';
    riskLabel =
      'Riesgo Alto — Acción inmediata de resguardo y bloqueo preventivo';
  } else if (score >= 25) {
    riskLevel = 'medio';
    riskLabel =
      'Riesgo Medio — Exposición detectable; conviene blindar dispositivo y accesos';
  }

  const urgentAsfiRecommended =
    riskLevel === 'alto' ||
    step2.noticedUnknownMovementsOrAlerts ||
    step3.needsUrgentAction;

  // Paso 3: Recomendaciones prácticas (sin pedir claves ni datos sensibles)
  const step3Recommendations: string[] = [];

  if (step1.hasRemoteAccessApps || step1.hasExternalApkOrLoanApps) {
    step3Recommendations.push(
      'Desconecta temporalmente Wi-Fi/datos en el teléfono afectado si sospechas control remoto, desinstala apps remotas o APKs externos y evita abrir tu banca móvil desde ese equipo hasta limpiarlo.'
    );
  }

  if (urgentAsfiRecommended) {
    step3Recommendations.push(
      `Contacta a ${bankLabel} únicamente por su canal oficial (línea verificada o agencia física) para solicitar bloqueo preventivo de tarjeta/banca digital y preserva capturas de pantalla y extractos sin compartir jamás contraseñas, PINs ni códigos SMS.`
    );
    step3Recommendations.push(
      `Si existieran débitos o transferencias no autorizadas en ${bankLabel}, ingresa un reclamo formal en su Punto de Reclamo (PRM) exigiendo código de seguimiento y prepara el escalamiento ante la Defensoría del Consumidor Financiero de ASFI.`
    );
  } else {
    step3Recommendations.push(
      `Mantén activa la biometría y alertas de consumo en ${bankLabel}, y cambia tus claves únicamente desde la app oficial (nunca desde enlaces externos ni compartiendo códigos con terceros).`
    );
  }

  if (step3.considersMovingMoney) {
    step3Recommendations.push(
      'Si decides resguardar o mover tus fondos temporalmente, hazlo solo desde un dispositivo limpio y por canales oficiales verificados; nunca transfieras a supuestas "cuentas seguras" indicadas por llamadas o mensajes.'
    );
  }

  if (step3.prefersDiversifyingAsfi) {
    step3Recommendations.push(
      'Para diversificar con criterio, opera exclusivamente con entidades reguladas por la ASFI en Bolivia y separa tu cuenta de uso diario de tu cuenta principal de ahorros (idealmente sin banca móvil expuesta en el celular de uso cotidiano).'
    );
  }

  const summary =
    riskLevel === 'alto'
      ? `Diagnóstico para ${bankLabel}: nivel de riesgo ALTO (puntaje ${score}/100). Se detectaron señales críticas de exposición móvil o incidentes en cuenta; recomendamos contención inmediata, limpieza del dispositivo y respaldo formal en Punto de Reclamo (PRM) / ASFI.`
      : riskLevel === 'medio'
      ? `Diagnóstico para ${bankLabel}: nivel de riesgo MEDIO (puntaje ${score}/100). Existen factores de vulnerabilidad corregibles; conviene revocar permisos sensibles, reforzar claves desde canales oficiales y definir un plan de resguardo preventivo.`
      : `Diagnóstico para ${bankLabel}: nivel de riesgo BAJO (puntaje ${score}/100). No se observan señales críticas inmediatas, aunque es recomendable aplicar buenas prácticas preventivas y resguardo en entidades reguladas por ASFI.`;

  return {
    riskLevel,
    riskLabel,
    score,
    summary,
    step1Findings,
    step2Findings,
    step3Recommendations,
    urgentAsfiRecommended,
  };
}
