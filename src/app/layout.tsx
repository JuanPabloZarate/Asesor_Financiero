import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Crédito Asesor Bolivia | ¿Subió la cuota de tu crédito? Baja tu cuota o reclama ante ASFI',
  description:
    'Descubre en 60 segundos cuánto puedes bajar la cuota de tu crédito en Bolivia, si aplica reprogramación o reclamo ante ASFI, y verifica cómo te cubre tu seguro.',
  icons: {
    icon: '/brand/logo-ca-dark.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-BO">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
