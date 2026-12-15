# Changelog

All notable changes to this project will be documented in this file.

## [0.2.0] - 2026-12-15

### Added
- **Dedicated Analysis Page (`/analisis`)** ([`src/app/analisis/page.tsx`](src/app/analisis/page.tsx)):
  - Reads diagnostic input and results from `sessionStorage` (`credito_asesor_analisis`), with URL `searchParams` (`cuota`, `aumento`) local fallback wrapped in `<Suspense>` for static/build compatibility.
  - Displays summary cards comparing previous installment, regulatory maximum, and current installment.
  - Breaks down possible increase causes (TRe, desgravamen/cesantía, additional insurance) and projected monthly/annual savings in Bs.
  - Presents Diagnóstico Express benefits (Bs. 45 vs Bs. 90, 100% guarantee) with CTAs to open `ExpressRequestModal` or `ChatWidget`.
- **Dedicated Information Page (`/informacion`)** ([`src/app/informacion/page.tsx`](src/app/informacion/page.tsx)):
  - Hosts the informational sections (`#dolor-cuota`, `#como-verificar`, `#ejemplos-cuota`) moved from the landing page, with navigation back to `/` and `ChatWidget` integration.

### Changed
- **Action-Focused Landing Page** ([`src/app/page.tsx`](src/app/page.tsx)):
  - Refactored to a focused landing page centered on `<FreeDiagnostic />` with a unified header (Logo + "Crédito Asesor", `/informacion` link, `sm:inline-flex` "Panel Admin") and bottom padding (`pb-24`) to prevent overlap with the floating `ChatWidget`.
  - Removed duplicate header/mobile CTAs and long informational sections.
- **Simplified Two-Step Simulator** ([`src/components/FreeDiagnostic.tsx`](src/components/FreeDiagnostic.tsx)):
  - Replaced preset pill button rows with synced range sliders and numeric inputs for previous installment (`500–15000 Bs.`, step `100`) and installment increase (`En Bs.` `50–3000`, step `50`; `En %` `1–50`, step `1`).
  - Added two-step verification flow: calls `/api/chat` (`action: 'diagnostic'`) with `localFallbackDiagnostic`, persists `{ input, result }` to `sessionStorage`, shows a concise quick-verdict summary with a "Recalcular" reset option, and navigates to `/analisis` via "Analizar mi cuota de Crédito".
- **Copy & Mobile Consistency Cleanup** ([`src/app/layout.tsx`](src/app/layout.tsx), [`src/components/ChatWidget.tsx`](src/components/ChatWidget.tsx), [`src/components/ExpressRequestModal.tsx`](src/components/ExpressRequestModal.tsx), [`src/components/QrPaymentCard.tsx`](src/components/QrPaymentCard.tsx)):
  - Replaced "60 segundos" / "60 seg" references with "al instante".
  - Removed visible "Bolivia" references across UI copy, metadata, labels, and `alt`/`aria-label` attributes while preserving local financial terms (Bs., ASFI, BCB, bank names).
  - Improved mobile layout spacing and button responsiveness in `ChatWidget` and `ExpressRequestModal`.
