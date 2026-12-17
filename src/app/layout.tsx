import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Asesor Bancario | ¿Subió la cuota de tu crédito? Baja tu cuota o reclama ante ASFI',
  description:
    'Descubre al instante cuánto puedes bajar la cuota de tu crédito, si aplica reprogramación o reclamo ante ASFI, y verifica cómo te cubre tu seguro.',
  icons: {
    icon: '/brand/logo-ab-dark.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-BO" className="overflow-x-clip">
      <body className="min-h-dvh overflow-x-clip bg-slate-50 font-sans text-slate-900 antialiased selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
