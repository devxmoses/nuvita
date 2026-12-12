import { notFound } from 'next/navigation';
import { DashShell, type NavGroup } from '@/components/dash/shell';
import { requireSession } from '@/lib/session';
import { getCurrentUser } from '@/lib/data';
import { api } from '@/lib/api';

export const metadata = { title: { default: 'Admin console', template: '%s | Nuvita admin' } };

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
    const session = await requireSession('/admin');
    // a 404, not a 403: the console's existence is not advertised to non-admins
    if (!session.isAdmin) notFound();
    const user = (await getCurrentUser())!;
    const overview = await api<{ queues: { pendingVendors: number; pendingSpecies: number } }>('/admin/overview').catch(() => null);

    const nav: NavGroup[] = [
        { items: [{ href: '/admin', label: 'Overview', icon: 'chart' }] },
        { label: 'Marketplace', items: [
            { href: '/admin/orders', label: 'Orders', icon: 'truck' },
            { href: '/admin/vendors', label: 'Vendors & payouts', icon: 'store', count: overview?.queues.pendingVendors },
            { href: '/admin/catalogue', label: 'Markets & categories', icon: 'layers' },
            { href: '/admin/species', label: 'Species', icon: 'paw', count: overview?.queues.pendingSpecies },
        ] },
        { label: 'People', items: [{ href: '/admin/users', label: 'Users', icon: 'users' }, { href: '/support', label: 'Support desk', icon: 'message' }] },
    ];
    return <DashShell role="Admin" nav={nav} user={user} org={{ name: 'Nuvita operations', color: '#2f7d53', sub: 'Marketplace console' }}>{children}</DashShell>;
}
