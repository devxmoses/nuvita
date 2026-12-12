import { requireAgent } from '@/lib/support';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { Kpi } from '@/components/dash/charts';
import { CATEGORY_LABEL, PriorityBadge, SlaBadge, StatusBadge } from '@/components/support/badges';
import { api, toQuery } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { Ticket } from '@/lib/types';

interface Stats {
    byStatus: Record<string, number>; openByPriority: Record<string, number>; breached: number; atRisk: number;
    last30Days: { medianFirstResponseMinutes: number | null; firstResponseWithinTarget: number | null; resolved: number };
}

const VIEWS = [
    { key: '', label: 'Open' },
    { key: 'unassigned', label: 'Unassigned' },
    { key: 'mine', label: 'Mine' },
    { key: 'WAITING_ON_CUSTOMER', label: 'Waiting on customer' },
    { key: 'ESCALATED', label: 'Escalated' },
    { key: 'RESOLVED', label: 'Resolved' },
];

const minutes = (m: number | null) => (m === null ? '—' : m < 60 ? `${m} min` : `${Math.round(m / 6) / 10} h`);

export default async function QueuePage({ searchParams }: PageProps<'/support'>) {
    await requireAgent();
    const { view, q, priority } = await searchParams;
    const current = typeof view === 'string' ? view : '';
    const query = {
        status: ['WAITING_ON_CUSTOMER', 'ESCALATED', 'RESOLVED'].includes(current) ? current : undefined,
        assignee: current === 'mine' ? 'me' : current === 'unassigned' ? 'unassigned' : undefined,
        priority: typeof priority === 'string' ? priority : undefined,
        q: typeof q === 'string' ? q : undefined,
    };
    const [tickets, stats] = await Promise.all([api<Ticket[]>(`/support/queue${toQuery(query)}`), api<Stats>('/support/stats')]);
    const open = (stats.byStatus.NEW ?? 0) + (stats.byStatus.OPEN ?? 0) + (stats.byStatus.WAITING_ON_CUSTOMER ?? 0) + (stats.byStatus.ESCALATED ?? 0);

    return (
        <>
            <PageHead title="Ticket queue" sub="Most urgent first: by priority, then by how soon the first response is due." />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi label="Open tickets" value={open} hint={`${stats.openByPriority.P1 ?? 0} P1 · ${stats.openByPriority.P2 ?? 0} P2`} />
                <Kpi label="Response overdue" value={<span className={stats.breached ? 'text-danger' : ''}>{stats.breached}</span>} hint={`${stats.atRisk} more due soon`} />
                <Kpi label="Median first response" value={minutes(stats.last30Days.medianFirstResponseMinutes)} hint="last 30 days" />
                <Kpi label="Answered within target" value={stats.last30Days.firstResponseWithinTarget === null ? '—' : `${stats.last30Days.firstResponseWithinTarget}%`} hint={`${stats.last30Days.resolved} resolved in 30 days`} />
            </div>

            <div className="mt-6 flex flex-wrap items-end gap-3 justify-between">
                <nav className="tabbar flex-1" aria-label="Queue views">
                    {VIEWS.map((v) => <Link key={v.key} href={v.key ? `/support?view=${v.key}` : '/support'} className="tab" aria-selected={current === v.key} role="tab">{v.label}</Link>)}
                </nav>
                <form className="flex gap-2" action="/support">
                    {current && <input type="hidden" name="view" value={current} />}
                    <label htmlFor="q" className="sr-only">Search tickets</label>
                    <input id="q" name="q" className="input input-sm w-64" placeholder="SUP-1001, subject or customer" defaultValue={query.q} />
                    <button className="btn btn-secondary btn-sm">Search</button>
                </form>
            </div>

            <div className="mt-4 panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Ticket</th><th>Customer</th><th>Priority</th><th>Status</th><th>First response</th><th>Assignee</th><th>Updated</th></tr></thead>
                    <tbody>
                        {tickets.map((t) => (
                            <tr key={t.id}>
                                <td>
                                    <Link href={`/support/tickets/${t.id}`} className="font-medium hover:underline">{t.subject}</Link>
                                    <span className="block text-xs text-ink-3"><span className="font-mono">{t.ref}</span> · {CATEGORY_LABEL[t.category]}{t.orderRef && <> · <span className="font-mono">{t.orderRef}</span></>}</span>
                                </td>
                                <td>{t.requester.name}<span className="block text-xs text-ink-3">{t.requester.email}</span></td>
                                <td><PriorityBadge priority={t.priority} /></td>
                                <td><StatusBadge status={t.status} /></td>
                                <td><SlaBadge sla={t.sla} /></td>
                                <td>{t.assignee?.name ?? <span className="text-ink-3">Unassigned</span>}</td>
                                <td className="whitespace-nowrap text-ink-3">{timeAgo(t.updatedAt)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {tickets.length === 0 && <p className="p-10 text-center text-sm text-ink-3">Nothing here. Inbox zero.</p>}
            </div>
        </>
    );
}
