'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  ShieldCheck,
  UserCheck,
  Minimize2,
  Loader2,
  Upload,
  MessageCircle,
} from 'lucide-react';
import QrPaymentCard from './QrPaymentCard';
import { BOLIVIA_BANKS } from '@/data/knowledgeBase';
import type {
  ChatMessage,
  ChatOption,
  DiagnosticInput,
  DiagnosticResult,
  OrderStatus,
  QROrder,
} from '@/types';

export interface DiagnosticPayload {
  input: DiagnosticInput;
  result: DiagnosticResult;
  requestId?: number;
  startNewConversation?: boolean;
}

interface ChatWidgetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  diagnosticPayload?: DiagnosticPayload | null;
}

const BOLIVIA_CITIES = [
  'La Paz',
  'Santa Cruz',
  'Cochabamba',
  'El Alto',
  'Tarija',
  'Sucre',
  'Oruro',
  'Potosí',
  'Trinidad',
  'Cobija',
];

function getOrCreateAnonymousId(): string {
  if (typeof window === 'undefined') return 'anon-ssr';
  const key = 'cuotaclara_anon_id';
  let existing = window.localStorage.getItem(key);
  if (!existing) {
    existing = `anon_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    window.localStorage.setItem(key, existing);
  }
  return existing;
}

function getUtmParams() {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get('utm_source') || undefined,
    utm_campaign: params.get('utm_campaign') || undefined,
    utm_content: params.get('utm_content') || undefined,
  };
}

export default function ChatWidget({
  isOpen,
  onOpenChange,
  diagnosticPayload,
}: ChatWidgetProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerCity, setCustomerCity] = useState('La Paz');
  const [bankName, setBankName] = useState(BOLIVIA_BANKS[0] || 'Banco Unión');
  const [caseDescription, setCaseDescription] = useState('');
  const [paymentPlanFileName, setPaymentPlanFileName] = useState<string | undefined>(undefined);
  const [paymentPlanFileData, setPaymentPlanFileData] = useState<string | undefined>(undefined);
  const [activeOrder, setActiveOrder] = useState<QROrder | null>(null);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const lastDiagnosticSentRef = useRef<string | null>(null);
  const userRequestedDiagnosticRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, showLeadForm, activeOrder, isLoading]);

  const sendChatRequest = useCallback(
    async (params: {
      message?: string;
      optionClicked?: string;
      intent?: string;
      quickReplyUsed?: boolean;
      init?: boolean;
      diag?: DiagnosticPayload | null;
      forceNewSession?: boolean;
    }) => {
      setIsLoading(true);
      const startTime = Date.now();
      const shouldMinDelay = Boolean(params.init || messages.length === 0);
      try {
        const anonymousId = getOrCreateAnonymousId();
        const utm = getUtmParams();
        const storedSessionId = params.forceNewSession
          ? null
          : sessionId ||
            (typeof window !== 'undefined'
              ? window.localStorage.getItem('cuotaclara_session_id')
              : null);

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: storedSessionId || undefined,
            forceNewSession: Boolean(params.forceNewSession),
            anonymousId,
            message: params.message,
            optionClicked: params.optionClicked,
            intent: params.intent,
            quickReplyUsed: Boolean(params.quickReplyUsed),
            diagnosticContext: params.diag
              ? { ...params.diag.input, ...params.diag.result }
              : undefined,
            ...utm,
          }),
        });

        if (!res.ok) throw new Error('Error de conexión con el asesor');
        const data = await res.json();

        if (shouldMinDelay) {
          const elapsed = Date.now() - startTime;
          if (elapsed < 850) {
            await new Promise((resolve) => setTimeout(resolve, 850 - elapsed));
          }
        }

        if (data.session?.id) {
          setSessionId(data.session.id);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('cuotaclara_session_id', data.session.id);
          }
        }

        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(data.messages);
        } else if (data.reply) {
          const isFromSolicitar = Boolean(params.diag && params.init);
          const cleanOptions = isFromSolicitar
            ? (data.reply.options || []).filter(
                (o: ChatOption) =>
                  o.intent !== 'fast_track_buy' &&
                  !o.label.toLowerCase().includes('quiero')
              )
            : data.reply.options;
          const cleanContent = isFromSolicitar
            ? `¡Perfecto! Ya tengo tu cálculo (cuota aprox. ${params.diag?.input.currentInstallmentBs} Bs., suba ${params.diag?.input.increaseAmountBs || 0} Bs.). Completa estos datos rápidos abajo para generar tu orden y activar tu Diagnóstico Express (Bs. 49):`
            : data.reply.message;

          const assistantMsg: ChatMessage = {
            id: `msg_${Date.now()}`,
            session_id: data.session?.id || storedSessionId || 'local',
            role: 'assistant',
            content: cleanContent,
            options_shown: cleanOptions,
            node_at_time: data.reply.next_node || 1,
            quick_reply_used: false,
            tokens_used: data.reply.tokens_used || 0,
            latency_ms: 0,
            created_at: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, assistantMsg]);

          if (isFromSolicitar && !activeOrder) {
            setShowLeadForm(true);
          }
        }

        if (data.order) {
          setActiveOrder(data.order);
        }

        if (
          userRequestedDiagnosticRef.current &&
          (data.reply?.should_request_lead_capture ||
            data.reply?.should_show_qr ||
            data.reply?.next_node === 4)
        ) {
          if (!activeOrder) {
            setShowLeadForm(true);
          }
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            session_id: sessionId || 'local',
            role: 'assistant',
            content:
              '¡Hola! Estoy aquí para ayudarte con la cuota de tu crédito. ¿Quieres ver cómo funciona el Diagnóstico Express (49 Bs.) o prefieres que revisemos tu cuota?',
            options_shown: [
              { label: 'Quiero mi Diagnóstico Express (49 Bs.)', intent: 'fast_track_buy', next_node: 4 },
              { label: '¿Cómo pueden bajar mi cuota?', intent: 'resolve_doubt', next_node: 2 },
            ],
            node_at_time: 1,
            quick_reply_used: false,
            tokens_used: 0,
            latency_ms: 0,
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, activeOrder, messages.length]
  );

  // Initialize chat when opened
  useEffect(() => {
    if (!isOpen) return;

    const diagKey = diagnosticPayload
      ? `${diagnosticPayload.requestId ?? ''}_${JSON.stringify(diagnosticPayload.input)}`
      : null;

    if (!initializedRef.current) {
      initializedRef.current = true;
      lastDiagnosticSentRef.current = diagKey;
      const startFresh = Boolean(diagnosticPayload?.startNewConversation);
      if (startFresh && typeof window !== 'undefined') {
        window.localStorage.removeItem('cuotaclara_session_id');
        setSessionId(null);
        setMessages([]);
        setActiveOrder(null);
        userRequestedDiagnosticRef.current = Boolean(diagnosticPayload);
        setShowLeadForm(false);
      }
      sendChatRequest({
        init: true,
        forceNewSession: startFresh,
        message: diagnosticPayload
          ? `Solicito asesoría rápida: cuota actual ${diagnosticPayload.input.currentInstallmentBs} Bs., subió ${diagnosticPayload.input.increaseAmountBs || 0} Bs. (ahorro estimado ${diagnosticPayload.result.estimatedMonthlySavingsMinBs}–${diagnosticPayload.result.estimatedMonthlySavingsMaxBs} Bs./mes).`
          : undefined,
        diag: diagnosticPayload,
      });
      return;
    }

    if (diagKey && diagKey !== lastDiagnosticSentRef.current) {
      lastDiagnosticSentRef.current = diagKey;
      const startFresh = Boolean(diagnosticPayload?.startNewConversation);
      if (startFresh && typeof window !== 'undefined') {
        window.localStorage.removeItem('cuotaclara_session_id');
        setSessionId(null);
        setMessages([]);
        setActiveOrder(null);
        userRequestedDiagnosticRef.current = Boolean(diagnosticPayload);
        setShowLeadForm(false);
      }
      sendChatRequest({
        init: startFresh,
        forceNewSession: startFresh,
        message: `Solicito asesoría rápida: cuota actual ${diagnosticPayload?.input.currentInstallmentBs} Bs., subió ${diagnosticPayload?.input.increaseAmountBs || 0} Bs. (ahorro estimado ${diagnosticPayload?.result.estimatedMonthlySavingsMinBs}–${diagnosticPayload?.result.estimatedMonthlySavingsMaxBs} Bs./mes).`,
        diag: diagnosticPayload,
      });
    }
  }, [isOpen, diagnosticPayload, sendChatRequest]);

  // Poll order status while awaiting_validation
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'awaiting_validation') return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/orders?orderCode=${encodeURIComponent(activeOrder.order_code)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const updated: QROrder | undefined = data.order;
        if (updated && updated.status !== activeOrder.status) {
          setActiveOrder(updated);
          if (updated.status === 'approved') {
            setMessages((prev) => [
              ...prev,
              {
                id: `approved_${Date.now()}`,
                session_id: sessionId || updated.session_id,
                role: 'assistant',
                content: `✅ ¡Pago confirmado para tu orden ${updated.order_code}! Ya activamos tu Diagnóstico Express. Un especialista financiero revisará tu caso y te escribirá por WhatsApp al ${customerPhone || updated.customer_phone || 'tu número'} en menos de 15 minutos.`,
                options_shown: [
                  { label: '¿Qué documentos debo tener listos?', intent: 'resolve_doubt' },
                  { label: 'Ver Asesoría Completa', intent: 'upsell_inquiry' },
                ],
                node_at_time: 5,
                quick_reply_used: false,
                tokens_used: 0,
                latency_ms: 0,
                created_at: new Date().toISOString(),
              },
            ]);
          }
        }
      } catch {
        // Ignore polling transient error
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [activeOrder, sessionId, customerPhone]);

  const handleOptionClick = async (option: ChatOption) => {
    if (isLoading) return;

    const userBubble: ChatMessage = {
      id: `user_${Date.now()}`,
      session_id: sessionId || 'local',
      role: 'user',
      content: option.label,
      node_at_time: option.next_node || 2,
      quick_reply_used: true,
      tokens_used: 0,
      latency_ms: 0,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userBubble]);

    const wantsDiagnostic =
      option.intent === 'fast_track_buy' ||
      /quiero|diagn[oó]stico|solicitar/i.test(option.label);

    if (wantsDiagnostic) {
      userRequestedDiagnosticRef.current = true;
      if (!activeOrder) {
        setShowLeadForm(true);
      }
    }

    await sendChatRequest({
      message: option.label,
      optionClicked: option.label,
      intent: option.intent,
      quickReplyUsed: true,
    });
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isLoading) return;

    setInputText('');
    if (/(quiero\s+(el\s+|mi\s+)?diagn[oó]stico|s[ií],?\s*quiero|solicitar\s+diagn[oó]stico)/i.test(trimmed)) {
      userRequestedDiagnosticRef.current = true;
    }
    const userBubble: ChatMessage = {
      id: `user_${Date.now()}`,
      session_id: sessionId || 'local',
      role: 'user',
      content: trimmed,
      node_at_time: 2,
      quick_reply_used: false,
      tokens_used: 0,
      latency_ms: 0,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userBubble]);

    await sendChatRequest({
      message: trimmed,
      quickReplyUsed: false,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPaymentPlanFileName(undefined);
      setPaymentPlanFileData(undefined);
      return;
    }
    setPaymentPlanFileName(file.name);
    if (file.size <= 280 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPaymentPlanFileData(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setPaymentPlanFileData(undefined);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) return;

    setIsCreatingOrder(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId || undefined,
          anonymousId: getOrCreateAnonymousId(),
          productSlug: 'diagnostico-express-cuota',
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerCity,
          bankName: bankName || undefined,
          caseDescription: caseDescription.trim() || undefined,
          paymentPlanFileName,
          paymentPlanFileData,
        }),
      });

      if (!res.ok) throw new Error('No se pudo generar el QR');
      const data = await res.json();

      if (data.order) {
        setActiveOrder(data.order);
        setShowLeadForm(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `express_ready_${Date.now()}`,
            session_id: sessionId || data.order.session_id,
            role: 'assistant',
            content: `✅ ¡Solicitud registrada, ${customerName.trim()}! Tu código de orden es ${data.order.order_code} (${data.order.amount_bs} Bs.). Verificaremos todos los puntos y cambios correspondientes a la normativa legal, ASFI y del banco correspondiente (${bankName || 'tu entidad'}), incluyendo tu plan de pagos, seguro y opciones de reprogramación. Escanea el QR abajo y pulsa "Ya pagué".`,
            options_shown: [
              { label: '¿Qué documentos debo tener listos?', intent: 'resolve_doubt', next_node: 5 },
              { label: 'Ver Asesoría Completa (250 Bs.)', intent: 'upsell_inquiry', next_node: 5 },
            ],
            node_at_time: 4,
            quick_reply_used: false,
            tokens_used: 0,
            latency_ms: 0,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `qr_err_${Date.now()}`,
          session_id: sessionId || 'local',
          role: 'assistant',
          content:
            'Hubo un problema temporal al generar tu QR. Por favor intenta de nuevo en unos segundos.',
          node_at_time: 4,
          quick_reply_used: false,
          tokens_used: 0,
          latency_ms: 0,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const handleConfirmPayment = async (receiptNote?: string) => {
    if (!activeOrder) return;
    setIsConfirmingPayment(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: activeOrder.id,
          orderCode: activeOrder.order_code,
          status: 'awaiting_validation' as OrderStatus,
          receiptNote,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.order) {
          setActiveOrder(data.order);
        } else {
          setActiveOrder({ ...activeOrder, status: 'awaiting_validation' });
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `awaiting_${Date.now()}`,
            session_id: sessionId || activeOrder.session_id,
            role: 'assistant',
            content: `¡Recibido! Tu orden ${activeOrder.order_code} está en validación (toma unos minutos). Te avisaremos aquí mismo y a tu WhatsApp apenas se confirme el abono.`,
            options_shown: [
              { label: '¿Cuánto tarda la validación?', intent: 'resolve_doubt' },
            ],
            node_at_time: 5,
            quick_reply_used: false,
            tokens_used: 0,
            latency_ms: 0,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const lastAssistantMessage = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant');

  return (
    <>
      {/* Floating launcher button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-40 flex min-h-[44px] items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-white shadow-xl shadow-slate-900/25 ring-2 ring-emerald-400/70 transition hover:scale-105 hover:bg-slate-800 active:scale-95 sm:bottom-5 sm:right-5"
          aria-label="Abrir chat de asesoría financiera"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <div className="text-left">
            <p className="text-xs font-extrabold leading-tight whitespace-nowrap">
              Asesor IA · Asesor Bancario
            </p>
          </div>
          <MessageSquare className="h-4 w-4 shrink-0 text-emerald-400" />
        </button>
      )}

      {/* Expandable chat panel */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[620px] sm:max-h-[88vh] sm:w-[410px] sm:rounded-3xl sm:border sm:border-slate-200">
          {/* Header */}
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white sm:rounded-t-3xl">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold leading-tight">
                  Asesor Bancario
                </h3>
                <p className="flex items-center gap-1 truncate text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  En línea · Respuesta en segundos
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 transition hover:bg-slate-800 hover:text-white active:scale-95"
                aria-label="Minimizar chat"
              >
                <Minimize2 className="h-5 w-5 sm:hidden" />
                <X className="hidden h-5 w-5 sm:block" />
              </button>
            </div>
          </div>

          {/* Compact active order bar */}
          {activeOrder && (
            <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-extrabold text-slate-900">
                  Orden {activeOrder.order_code}
                </span>
                <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  {activeOrder.status === 'approved'
                    ? 'Aprobado'
                    : activeOrder.status === 'awaiting_validation'
                      ? 'En validación'
                      : activeOrder.status === 'rejected'
                        ? 'Revisar pago'
                        : `${activeOrder.amount_bs} Bs.`}
                </span>
              </div>
              <a
                href={`https://wa.me/59167320332?text=${encodeURIComponent(
                  `Hola Asesor Bancario, mi número de orden es ${activeOrder.order_code} (Diagnóstico Express ${activeOrder.amount_bs} Bs.). Quisiera continuar por WhatsApp.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#25D366]/15 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-[#25D366]/25"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#16a34a]" />
                WhatsApp
              </a>
            </div>
          )}

          {/* Messages area */}
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-slate-50 p-3.5 sm:p-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs sm:max-w-[85%] sm:text-[13px] ${
                      isUser
                        ? 'rounded-br-sm bg-emerald-600 font-medium text-white'
                        : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {/* Quick reply chips on last assistant message */}
            {!isLoading &&
              lastAssistantMessage?.options_shown &&
              lastAssistantMessage.options_shown.length > 0 && (
                <div className="flex flex-col items-start gap-2 pt-1">
                  {lastAssistantMessage.options_shown.map((opt, idx) => (
                    <button
                      key={`${opt.label}-${idx}`}
                      type="button"
                      onClick={() => handleOptionClick(opt)}
                      className={`min-h-[44px] rounded-2xl border px-3.5 py-2.5 text-left text-sm font-bold transition active:scale-95 sm:rounded-full sm:py-2 sm:text-xs ${
                        opt.intent === 'fast_track_buy' || idx === 0
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

            {/* Minimal lead capture form */}
            {showLeadForm && !activeOrder && (
              <form
                onSubmit={handleLeadSubmit}
                className="animate-fade-slide-up rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-sm"
              >
                <div className="mb-2.5 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <p className="text-xs font-extrabold text-slate-900">
                    Datos rápidos para tu Diagnóstico Express (49 Bs.)
                  </p>
                </div>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    inputMode="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Tu nombre completo"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                  />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="WhatsApp (ej. 7XXXXXXX)"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                    />
                    <select
                      value={customerCity}
                      autoComplete="address-level2"
                      onChange={(e) => setCustomerCity(e.target.value)}
                      aria-label="Ciudad"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                    >
                      {BOLIVIA_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    aria-label="Banco o entidad financiera"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                  >
                    {BOLIVIA_BANKS.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 hover:border-emerald-500 hover:bg-emerald-50/40">
                    <span className="flex min-w-0 items-center gap-1.5 font-medium">
                      <Upload className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="truncate">
                        {paymentPlanFileName
                          ? paymentPlanFileName
                          : 'Subir/escanear plan de pagos (opcional)'}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <textarea
                    rows={2}
                    inputMode="text"
                    enterKeyHint="done"
                    value={caseDescription}
                    onChange={(e) => setCaseDescription(e.target.value)}
                    placeholder="Breve descripción de lo que sucedió (ej. cuánto subió tu cuota o seguro)..."
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={isCreatingOrder}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
                  >
                    {isCreatingOrder ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Registrando solicitud...
                      </>
                    ) : (
                      'Solicitar Diagnóstico Express (49 Bs.)'
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* QR Payment Card */}
            {activeOrder && (
              <div className="animate-fade-slide-up">
                <QrPaymentCard
                  orderCode={activeOrder.order_code}
                  amountBs={activeOrder.amount_bs}
                  status={activeOrder.status}
                  onConfirmPayment={handleConfirmPayment}
                  isSubmitting={isConfirmingPayment}
                />
              </div>
            )}

            {isLoading && (
              <div className="flex flex-col items-start">
                <div
                  className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs"
                  aria-label="El asesor está escribiendo"
                >
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input bar */}
          <div className="border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-b-3xl sm:pb-3">
            <form onSubmit={handleSendText} className="flex items-center gap-2">
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                enterKeyHint="send"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Escribe tu duda (ej. tasa, seguro, QR)..."
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={isLoading || !inputText.trim()}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Enviar mensaje"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Confidencial · Normativa ASFI
              </span>
              {!activeOrder && !showLeadForm && (
                <button
                  type="button"
                  onClick={() => {
                    userRequestedDiagnosticRef.current = true;
                    setShowLeadForm(true);
                  }}
                  className="inline-flex min-h-[36px] items-center rounded-lg px-2 py-1 font-bold text-emerald-700 hover:bg-emerald-50 hover:underline"
                >
                  Ir directo al Express (49 Bs.)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
