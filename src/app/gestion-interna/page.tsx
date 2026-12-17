import type { Metadata } from 'next';
import AdminDashboard from '@/components/admin/AdminDashboard';

export const metadata: Metadata = {
  title: 'Gestión Interna | Asesor Bancario',
  robots: {
    index: false,
    follow: false,
  },
};

export default function GestionInternaPage() {
  return <AdminDashboard />;
}
