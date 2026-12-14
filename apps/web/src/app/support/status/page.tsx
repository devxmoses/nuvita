import { requireAgent } from '@/lib/support';
import type { Metadata } from 'next';
import { PageHead } from '@/components/dash/shell';
import { Icon } from '@/components/icon';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'System status' };

type State = 'ok' | 'degraded' | 'down' | 'not_configured';
interface Status { overall: State; checkedAt: string; uptimeSeconds: number; checks: { name: string; state: State; latencyMs?: number; detail: string }[] }

const TONE: Record<State, { label: string; cls: string; icon: 'check' | 'alert' | 'x' | 'info' }> = {
    ok: { label: 'Operational', cls: 'text-success bg-success-50', icon: 'check' },
    degraded: { label: 'Degraded', cls: 'text-warning bg-warning-50', icon: 'alert' },
    down: { label: 'Down', cls: 'text-danger bg-danger-50', icon: 'x' },
    not_configured: { label: 'Not configured', cls: 'text-ink-3 bg-sunk', icon: 'info' },
};

// "Is it us?" - the first question when several customers report the same
// thing. Fresh on every load, nothing cached.
export default async function StatusPage() {
    await requireAgent();
    const status = await api<Status>('/support/status');
    const overall = TONE[status.overall];
    return (
        <>
            <PageHead title="System status" sub={`Checked ${formatDateTime(status.checkedAt)} · API up for ${Math.floor(status.uptimeSeconds / 3600)}h ${Math.floor((status.uptimeSeconds % 3600) / 60)}m`}
                actions={<a href="/support/status" className="btn btn-secondary btn-sm"><Icon name="refresh" className="w-4 h-4" />Check again</a>} />
            <div className={`panel p-5 flex items-center gap-3 ${overall.cls}`}>
                <Icon name={overall.icon} className="w-6 h-6" />
                <p className="font-semibold text-lg">{status.overall === 'ok' ? 'All systems operational' : status.overall === 'degraded' ? 'Some systems are degraded' : 'A system is down'}</p>
            </div>
            <ul className="mt-4 panel divide-line">
                {status.checks.map((c) => (
                    <li key={c.name} className="px-4 py-3 flex flex-wrap items-center gap-3">
                        <span className={`w-7 h-7 rounded-full grid place-items-center ${TONE[c.state].cls}`}><Icon name={TONE[c.state].icon} className="w-4 h-4" /></span>
                        <span className="font-medium w-48">{c.name}</span>
                        <span className="text-sm text-ink-2 flex-1 min-w-[200px]">{c.detail}</span>
                        {c.latencyMs !== undefined && <span className="text-xs text-ink-3 tabular">{c.latencyMs} ms</span>}
                        <span className="badge badge-neutral">{TONE[c.state].label}</span>
                    </li>
                ))}
            </ul>
            <p className="mt-4 text-sm text-ink-3">What to do for each state is in <span className="font-mono">technical-support/runbooks.md</span>.</p>
        </>
    );
}
