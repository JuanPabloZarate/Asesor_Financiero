export type ChatNode = 1 | 2 | 3 | 4 | 5 | 6;

export type SessionStatus =
  | 'exploring'
  | 'objection'
  | 'qr_sent'
  | 'awaiting_validation'
  | 'paid'
  | 'abandoned';

export type OrderStatus =
  | 'pending'
  | 'awaiting_validation'
  | 'approved'
  | 'rejected';

export type CreditType =
  | 'vivienda'
  | 'vivienda_social'
  | 'consumo'
  | 'pyme'
  | 'vehiculo'
  | 'otro';

export type CurrencyType = 'BOB' | 'USD';

export interface DiagnosticInput {
  creditType?: CreditType;
  currentInstallmentBs: number;
  increaseAmountBs?: number;
  increasePercent?: number;
  bankName?: string;
  currency?: CurrencyType;
  hasInsuranceIncrease?: boolean;
}

export interface FinancialNewsItem {
  title: string;
  summary: string;
  impact: string;
  dateLabel: string;
}

export interface DiagnosticResult {
  viability: 'alta' | 'media' | 'baja';
  viabilityLabel: string;
  estimatedMonthlySavingsMinBs: number;
  estimatedMonthlySavingsMaxBs: number;
  estimatedAnnualSavingsMaxBs: number;
  likelyCauses: string[];
  recommendedAction: string;
  hookSummary: string;
  recommendedProductSlug: string;
  financialNews?: FinancialNewsItem[];
}

export interface ProductKnowledgeBase {
  summary: string;
  benefits: string[];
  includes: string[];
  deliveryTime: string;
  guarantee: string;
  asfiContext: string[];
  commonObjections: Record<string, string>;
  upsell?: {
    name: string;
    price_bs: number;
    description: string;
    benefits: string[];
  };
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle?: string;
  price_bs: number;
  original_price_bs?: number;
  delivery_time?: string;
  guarantee?: string;
  qr_image_url?: string;
  active: boolean;
  knowledge_base: ProductKnowledgeBase;
}

export interface ChatOption {
  label: string;
  intent:
    | 'fast_track_buy'
    | 'resolve_doubt'
    | 'upsell_inquiry'
    | 'objection'
    | 'continue'
    | 'whatsapp_rescue'
    | string;
  next_node?: ChatNode;
}

export interface ChatSession {
  id: string;
  session_code: string;
  product_id: string;
  anonymous_id: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_city?: string | null;
  utm_source?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  current_node: ChatNode;
  status: SessionStatus;
  drop_off_node?: ChatNode | null;
  diagnostic_context?: (DiagnosticInput & Partial<DiagnosticResult>) | null;
  isTest?: boolean;
  dedupKey?: string | null;
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  options_shown?: ChatOption[] | null;
  option_clicked?: string | null;
  node_at_time: ChatNode;
  quick_reply_used: boolean;
  tokens_used: number;
  latency_ms: number;
  created_at: string;
}

export interface ChatInsight {
  id: string;
  session_id: string;
  intent_detected:
    | 'compra_directa'
    | 'duda_uso'
    | 'comparacion'
    | 'curioso'
    | string;
  main_objection:
    | 'precio'
    | 'envio'
    | 'desconfianza_qr'
    | 'garantia'
    | 'ninguna'
    | 'otra'
    | string;
  pain_point_quote: string;
  requested_new_product?: string | null;
  sentiment: 'positivo' | 'neutral' | 'frustrado';
  analyzed_at: string;
}

export interface QROrder {
  id: string;
  order_code: string;
  session_id: string;
  product_id: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_city?: string | null;
  bank_name?: string | null;
  case_description?: string | null;
  payment_plan_file_name?: string | null;
  payment_plan_file_data?: string | null;
  amount_bs: number;
  receipt_url?: string | null;
  receipt_note?: string | null;
  validation_mode: 'manual' | 'auto';
  status: OrderStatus;
  validated_by?: string | null;
  validated_at?: string | null;
  isTest?: boolean;
  dedupKey?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ChatEngineResponse {
  message: string;
  options: ChatOption[];
  next_node: ChatNode;
  tokens_used: number;
  cached: boolean;
  should_request_lead_capture?: boolean;
  should_show_qr?: boolean;
}

export type TreCurrency = 'BOB' | 'USD' | 'UFV';

export type TreCreditType =
  | 'vivienda'
  | 'vivienda_interes_social'
  | 'consumo'
  | 'pyme'
  | 'microcredito'
  | 'vehiculo'
  | 'otro';

export type TreRateModality =
  | 'variable_tre_spread'
  | 'fija'
  | 'mixta_fija_luego_variable';

export type TreReviewFrequency = 'mensual' | 'trimestral' | 'semestral' | 'anual';

export type TreSemaphore =
  | 'coincide_bcb'
  | 'posible_exceso'
  | 'inconsistente_fija_regulada';

export interface TreEntry {
  period: string; // YYYY-MM
  tre_mn: number; // % anual BOB
  tre_me: number; // % anual USD
  tre_ufv: number; // % anual UFV
  published_at: string; // YYYY-MM-DD
  source: string;
  verified?: boolean;
}

export interface TreAuditInput {
  currency: TreCurrency;
  creditType: TreCreditType;
  rateModality: TreRateModality;
  referencePeriod: string; // YYYY-MM (desembolso o última revisión)
  targetPeriod?: string; // YYYY-MM (opcional, por defecto último disponible)
  initialRateOrSpreadPct: number; // Tasa total inicial o Spread pactado (%)
  isSpreadOnly?: boolean; // true si el valor ingresado es solo Spread; false si es tasa total inicial
  reviewFrequency: TreReviewFrequency;
  previousInstallmentBs: number;
  currentInstallmentBs: number;
  bankName?: string;
  orderId?: string | null;
  customerName?: string | null;
}

export interface TreAuditResult {
  id: string;
  created_at: string;
  input: TreAuditInput;
  semaphore: TreSemaphore;
  semaphoreLabel: string;
  referencePeriod: string;
  currentPeriod: string;
  treInitialPct: number;
  treCurrentPct: number;
  deltaPercentagePoints: number;
  deltaBasisPoints: number;
  theoreticalRateInitialPct: number;
  theoreticalRateCurrentPct: number;
  estimatedInstallmentIncreasePct: number;
  actualInstallmentIncreaseBs: number;
  actualInstallmentIncreasePct: number;
  excessGapPct: number;
  observations: string[];
  whatsappSummary: string;
  expressReportBlock: string;
}

// ============================================================================
// Admin Servicio: Solicitudes del Proceso, Bases de Conocimiento y Voz del Cliente
// ============================================================================

export type ProcessRequestType =
  | 'tester_rapido'
  | 'analisis_express'
  | 'asesoria_completa'
  | 'consulta_chat';

export type ProcessRequestStatus =
  | 'pendiente'
  | 'en_revision'
  | 'confirmada'
  | 'rechazada';

export type ProcessRequestSource =
  | 'qr_order'
  | 'diagnostico'
  | 'chat_session'
  | 'manual';

export interface ProcessRequest {
  id: string;
  source: ProcessRequestSource;
  type: ProcessRequestType;
  status: ProcessRequestStatus;
  order_id?: string | null;
  order_code?: string | null;
  session_id?: string | null;
  session_code?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_city?: string | null;
  bank_name?: string | null;
  amount_bs?: number | null;
  summary: string;
  admin_notes?: string | null;
  confirmed_by?: string | null;
  confirmed_at?: string | null;
  isTest?: boolean;
  dedupKey?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProcessFunnelStep {
  key: 'arrived' | 'tester' | 'analysis' | 'confirmed';
  label: string;
  count: number;
  conversionFromStartPct: number;
  conversionFromPrevPct: number;
}

export interface ProcessFunnelSummary {
  arrivedCount: number;
  testerRequestsCount: number;
  analysisRequestsCount: number;
  confirmedCount: number;
  testerRatePct: number;
  analysisRatePct: number;
  confirmedRatePct: number;
  steps: ProcessFunnelStep[];
}

export interface ProcessMetricsSummary {
  arrivedCount: number;
  testerRequestsCount: number;
  analysisRequestsCount: number;
  pendingConfirmationCount: number;
  confirmedCount: number;
  rejectedCount: number;
  testCount?: number;
}

export type KnowledgeBaseStatus =
  | 'activo'
  | 'en_revision'
  | 'borrador'
  | 'desactualizado';

export type KnowledgeBaseCategory =
  | 'producto'
  | 'normativa_asfi'
  | 'objeciones'
  | 'playbook'
  | 'respuestas_rapidas'
  | 'faq'
  | 'bancos';

export interface KnowledgeBaseItem {
  id: string;
  slug: string;
  title: string;
  category: KnowledgeBaseCategory;
  summary: string;
  content: string;
  status: KnowledgeBaseStatus;
  tags: string[];
  notes?: string | null;
  source: string;
  updated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export type VocStatus = 'nuevo' | 'en_revision' | 'atendido' | 'archivado';

export type VocSource = 'chat' | 'diagnostico' | 'orden_qr' | 'manual';

export type VocSentiment = 'positivo' | 'neutral' | 'frustrado';

export interface VocEntry {
  id: string;
  source: VocSource;
  session_id?: string | null;
  order_id?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  bank_name?: string | null;
  message: string;
  topic: string;
  sentiment: VocSentiment;
  status: VocStatus;
  tags: string[];
  admin_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  isTest?: boolean;
  dedupKey?: string | null;
  created_at: string;
  updated_at: string;
}

export type ConversationResolutionStatus = 'pending' | 'in_progress' | 'resolved';

export interface ConversationContactInfo {
  name?: string | null;
  phone?: string | null;
  city?: string | null;
  bankName?: string | null;
}

export interface AIChatTurn {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  blockedByGuardrail?: boolean;
  guardrailReason?: string | null;
  quickAnalysis?: string | null;
  recommendedService?: string | null;
  requiresAdvisor?: boolean;
  allowWhatsAppRedirect?: boolean;
}

export interface AIChatConversation {
  id: string;
  sessionId: string;
  anonymousId?: string | null;
  messages: AIChatTurn[];
  messageCount: number;
  guardrailBlockedCount: number;
  lastGuardrailReason?: string | null;
  requiresAdvisor: boolean;
  qualificationReason?: string | null;
  serviceInterest?: string | null;
  recommendedService?: string | null;
  allowWhatsAppRedirect: boolean;
  quickAnalysisSummary?: string | null;
  resolutionStatus: ConversationResolutionStatus;
  resolutionNotes?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  contactInfo?: ConversationContactInfo | null;
  requestId?: string | null;
  orderCode?: string | null;
  created_at: string;
  updated_at: string;
  last_message_at: string;
}

export type ServiceRequestStatus =
  | 'pending'
  | 'in_progress'
  | 'resolved'
  | 'cancelled';

export interface ServiceRequest {
  id: string;
  request_code: string;
  session_id?: string | null;
  anonymous_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_city?: string | null;
  bank_name?: string | null;
  service_interest: string;
  service_slug?: string | null;
  summary: string;
  quick_analysis?: string | null;
  redirect_channel: 'whatsapp' | 'qr_order';
  whatsapp_url?: string | null;
  status: ServiceRequestStatus;
  advisor_notes?: string | null;
  isTest?: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// Diagnóstico de Seguridad Bancaria y Defensa ASFI
// ============================================================================

export interface SecurityStep1Input {
  hasUnknownApps: boolean;
  hasRemoteAccessApps: boolean;
  hasSmsAccessibilityPermissions: boolean;
  hasExternalApkOrLoanApps: boolean;
}

export interface SecurityStep2Input {
  receivedSuspiciousBankCalls: boolean;
  receivedPhishingLinks: boolean;
  noticedUnknownMovementsOrAlerts: boolean;
  usesSamePasswordElsewhere: boolean;
}

export interface SecurityStep3Input {
  bankName: string;
  considersMovingMoney: boolean;
  prefersDiversifyingAsfi: boolean;
  needsUrgentAction: boolean;
}

export interface SecurityDiagnosticInput {
  step1: SecurityStep1Input;
  step2: SecurityStep2Input;
  step3: SecurityStep3Input;
}

export interface SecurityDiagnosticResult {
  riskLevel: 'alto' | 'medio' | 'bajo';
  riskLabel: string;
  score: number;
  summary: string;
  step1Findings: string[];
  step2Findings: string[];
  step3Recommendations: string[];
  urgentAsfiRecommended: boolean;
}
