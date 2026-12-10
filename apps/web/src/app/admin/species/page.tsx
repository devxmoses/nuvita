import type { Metadata } from 'next';
import { PageHead } from '@/components/dash/shell';
import { SpeciesActions } from '@/components/admin/species-actions';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Species } from '@/lib/types';

export const metadata: Metadata = { title: 'Species' };

export default async function SpeciesPage() {
    const [pending, approved] = await Promise.all([
        api<(Species & { createdAt: string; suggestedBy?: { name: string } | null })[]>('/species/pending'),
        api<Species[]>('/species'),
    ]);
    return (
        <>
            <PageHead title="Species" sub="Vendors can suggest a species their product needs; it is usable on their own products at once and public once approved." />
            <section className="panel mb-6">
                <div className="panel-head"><h2 className="panel-title">Suggestions to review</h2><span className="text-xs text-ink-3">{pending.length}</span></div>
                {pending.length === 0 ? <p className="p-6 text-sm text-ink-3">Nothing waiting.</p> : (
                    <table className="table"><thead><tr><th>Name</th><th>Segment</th><th>Suggested</th><th /></tr></thead>
                        <tbody>{pending.map((s) => <tr key={s.id}><td className="font-medium">{s.name}</td><td>{s.segment}</td><td>{formatDate(s.createdAt)}</td><td><SpeciesActions species={s} approved={approved} /></td></tr>)}</tbody>
                    </table>
                )}
            </section>
            <section className="panel">
                <div className="panel-head"><h2 className="panel-title">Approved</h2><span className="text-xs text-ink-3">{approved.length}</span></div>
                <ul className="p-4 flex flex-wrap gap-2">{approved.map((s) => <li key={s.id} className="badge badge-neutral !h-7 !px-3">{s.name}<span className="text-ink-3 font-normal ml-1">{s.segment.toLowerCase()}</span></li>)}</ul>
            </section>
        </>
    );
}
