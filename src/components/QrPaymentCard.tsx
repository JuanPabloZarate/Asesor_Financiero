'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Check,
  QrCode,
  ShieldCheck,
  AlertCircle,
  Send,
  MessageCircle,
} from 'lucide-react';
import type { OrderStatus } from '@/types';

interface QrPaymentCardProps {
  orderCode: string;
  amountBs: number;
  status: OrderStatus;
  onConfirmPayment: (receiptNote?: string) => Promise<void> | void;
  isSubmitting?: boolean;
}

function generateQrMatrix(seedStr: string): boolean[][] {
  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );

  const drawFinder = (startR: number, startC: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[startR + r][startC + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }

      hash ^= r * 31 + c * 17;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (Math.abs(hash) % 10) < 5;
    }
  }

  return matrix;
}

export default function QrPaymentCard({
  orderCode,
  amountBs,
  status,
  onConfirmPayment,
  isSubmitting = false,
}: QrPaymentCardProps) {
  const [receiptNote, setReceiptNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [customQrError, setCustomQrError] = useState(false);
  const customQrUrl = process.env.NEXT_PUBLIC_QR_IMAGE_URL || '/qr-pago.png';
  const whatsappUrl = `https://wa.me/59167320332?text=${encodeURIComponent(
    `Hola Asesor Bancario, mi número de orden es ${orderCode} (Diagnóstico Express ${amountBs} Bs.). Quisiera continuar por WhatsApp.`
  )}`;

  const matrix = useMemo(() => generateQrMatrix(orderCode), [orderCode]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(orderCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored in non-HTTPS contexts
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2.5 sm:mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <QrCode className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pago QR Simple
            </p>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-slate-900">{orderCode}</span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200"
                title="Copiar código de orden"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copiar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium text-slate-500">Monto exacto</p>
          <p className="text-lg font-extrabold text-emerald-700">
            {amountBs.toFixed(0)} Bs.
          </p>
        </div>
      </div>

      {status === 'approved' ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-center">
          <CheckCircle2 className="mx-auto mb-1.5 h-8 w-8 text-emerald-600" />
          <p className="text-sm font-bold text-emerald-900">
            ¡Pago confirmado ({orderCode})!
          </p>
          <p className="mt-1 text-xs leading-relaxed text-emerald-800">
            Una vez validado, enviaremos tu diagnóstico por este medio y por WhatsApp. También te puedes contactar con nosotros por WhatsApp ahora:
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
          >
            <MessageCircle className="h-4 w-4" />
            Contactar por WhatsApp
          </a>
        </div>
      ) : status === 'awaiting_validation' ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-center">
          <Clock className="mx-auto mb-1.5 h-7 w-7 animate-pulse text-amber-600" />
          <p className="text-sm font-bold text-amber-900">
            Comprobante recibido — Validando pago
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-800">
            Una vez validado, enviaremos tu diagnóstico por este medio y por WhatsApp. También te puedes contactar con nosotros por WhatsApp ahora:
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
          >
            <MessageCircle className="h-4 w-4" />
            Contactar por WhatsApp
          </a>
        </div>
      ) : (
        <>
          {status === 'rejected' && (
            <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 sm:mb-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>
                No pudimos confirmar el abono anterior. Por favor verifica el monto exacto ({amountBs} Bs.) e intenta enviar nuevamente tu referencia.
              </span>
            </div>
          )}

          <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2.5 sm:p-3">
            <div className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200 sm:p-2.5">
              {!customQrError ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={customQrUrl}
                  alt={`Código QR de pago para orden ${orderCode}`}
                  className="h-40 w-auto max-w-full object-contain sm:h-48"
                  onError={() => setCustomQrError(true)}
                />
              ) : (
                <svg
                  viewBox="0 0 21 21"
                  className="h-36 w-36"
                  role="img"
                  aria-label={`Código QR de pago para orden ${orderCode}`}
                >
                  <rect width="21" height="21" fill="#ffffff" />
                  {matrix.map((row, r) =>
                    row.map((cell, c) =>
                      cell ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c}
                          y={r}
                          width={1}
                          height={1}
                          fill="#0f172a"
                        />
                      ) : null
                    )
                  )}
                </svg>
              )}
            </div>
            <p className="mt-1.5 text-center text-[11px] leading-snug text-slate-600 sm:mt-2">
              Escanea desde tu app bancaria (BNB, Unión, Mercantil, BCP, Bisa, FIE, Ganadero o Yape).
            </p>
          </div>

          <div className="mt-2.5 space-y-2 sm:mt-3">
            <label htmlFor={`qr-receipt-note-${orderCode}`} className="sr-only">
              Número de referencia o nombre del titular
            </label>
            <input
              id={`qr-receipt-note-${orderCode}`}
              type="text"
              inputMode="text"
              autoComplete="off"
              enterKeyHint="send"
              value={receiptNote}
              onChange={(e) => setReceiptNote(e.target.value)}
              placeholder="Opcional: Nro. de referencia o titular"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-sm"
            />
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onConfirmPayment(receiptNote.trim() || undefined)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <Send className="h-4 w-4" />
              {isSubmitting
                ? 'Enviando aviso...'
                : 'Ya pagué / Enviar comprobante'}
            </button>
          </div>

          <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 sm:mt-2.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Validación segura con código {orderCode} y garantía total</span>
          </div>
        </>
      )}
    </div>
  );
}
