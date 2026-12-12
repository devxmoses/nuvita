import { notFound } from 'next/navigation';
import { DashShell, type NavGroup } from '@/components/dash/shell';
import { requireSession } from '@/lib/session';
import { getCurrentUser } from '@/lib/data';
import { api } from '@/lib/api';

export const metadata = { title: { default: 'Support desk', template: '%s | Nuvita support' } };

interface Stats { byStatus: Record<string, number>; breached: number }

export default async function SupportLayout({ children }: LayoutProps<'/support'>) {
    const session = await requireSession('/support');
    // agents and admins only; everyone else is told the page does not exist
    if (!session.isSupport && !session.isAdmin) notFound();
    const user = (await getCurrentUser())!;
    const stats = await api<Stats>('/support/stats').catch(() => null);
    const waiting = (stats?.byStatus.NEW ?? 0) + (stats?.byStatus.OPEN ?? 0);

    const nav: NavGroup[] = [
        { items: [{ href: '/support', label: 'Ticket queue', icon: 'message', count: waiting }] },
        { label: 'Look up', items: [
            { href: '/support/customers', label: 'Customers', icon: 'users' },
            { href: '/support/orders', label: 'Orders', icon: 'truck' },
        ] },
        { label: 'Health', items: [{ href: '/support/status', label: 'System status', icon: 'chart', count: stats?.breached || undefined }] },
    ];
    return <DashShell role="Support" nav={nav} user={user} org={{ name: 'Customer support', color: '#1d5c8c', sub: user.isAdmin && !user.isSupport ? 'Admin access' : 'Support desk' }}>{children}</DashShell>;
}
