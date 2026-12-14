import { requireAgent } from '@/lib/support';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/dash/shell';
import { Icon } from '@/components/icon';
import { CATEGORY_LABEL, PriorityBadge, SlaBadge, StatusBadge, TEAM_LABEL } from '@/components/support/badges';
import { Thread } from '@/components/support/thread';
import { ReplyBox, TicketControls } from '@/components/support/workbench';
import { StatusLabel } from '@/components/status';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, money } from '@/lib/format';
import type { Ticket } from '@/lib/types';

export const metadata: Metadata = { title: 'Ticket' };

interface Customer360 {
    id: string; name: string; email: string; createdAt: string; activeSessions: number;
    orders: { id: string; ref: string; status: 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'; total: number; createdAt: string }[];
    ticketsRequested: Ticket[];
    addresses: { id: string; label: string | null; city: string; state: string; isDefault: boolean }[];
}

export default async function AgentTicketPage({ params }: PageProps<'/support/tickets/[id]'>) {
    await requireAgent();
    const { id } = await params;
    let ticket: Ticket;
    try {
        ticket = await api<Ticket>(`/support/tickets/${encodeURIComponent(id)}`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }
    const [macros, agents, customer] = await Promise.all([
        api<{ id: string; title: string; category: string; body: string }[]>('/support/macros'),
        api<{ id: string; name: string }[]>('/support/agents'),
        api<Customer360>(`/support/customers/${ticket.requesterId}`),
    ]);
    const otherTickets = customer.ticketsRequested.filter((t) => t.id !== ticket.id);

    return (
        <>
            <PageHead title={ticket.subject} sub={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{ticket.ref}</span>· {CATEGORY_LABEL[ticket.category]} · opened {formatDateTime(ticket.createdAt)} <PriorityBadge priority={ticket.priority} /> <StatusBadge status={ticket.status} /> <SlaBadge sla={ticket.sla} /></span>}
                actions={<Link href="/support" className="btn btn-ghost btn-sm"><Icon name="chevronLeft" className="w-4 h-4" />Queue</Link>} />

            <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
                <div className="space-y-5">
                    {ticket.escalatedTo && (
                        <p className="p-3 rounded-lg bg-danger-50 text-sm flex gap-2"><Icon name="arrowUp" className="w-4 h-4 text-danger flex-none mt-0.5" />Escalated to <b>{TEAM_LABEL[ticket.escalatedTo]}</b>. Keep the customer updated while they work on it.</p>
                    )}
                    {ticket.requestId && (
                        <div className="panel p-4 text-sm">
                            <p className="font-semibold flex items-center gap-2"><Icon name="search" className="w-4 h-4 text-brand" />Error reference from the customer</p>
                            <p className="mt-1 font-mono select-all">{ticket.requestId}</p>
                            <p className="mt-2 text-ink-3">Every API log line carries this id. Search the logs for it to see the exact request, its status and the error - see the runbook <span className="font-mono">technical-support/runbooks.md</span>.</p>
                        </div>
                    )}
                    <Thread messages={ticket.messages ?? []} requesterId={ticket.requesterId} viewer="agent" />
                    {ticket.status !== 'CLOSED' && <ReplyBox ticket={ticket} macros={macros} />}
                </div>

                <aside className="space-y-4">
                    <TicketControls ticket={ticket} agents={agents} />
                    <section className="panel p-4 text-sm">
                        <h2 className="panel-title">Customer</h2>
                        <Link href={`/support/customers/${customer.id}`} className="mt-2 block font-medium hover:underline">{customer.name}</Link>
                        <p className="text-ink-3">{customer.email}</p>
                        <p className="mt-2 text-xs text-ink-3">Customer since {formatDateTime(customer.createdAt)} · {customer.orders.length} orders · {customer.activeSessions} signed-in devices</p>
                        {customer.addresses[0] && <p className="mt-1 text-xs text-ink-3">Default address: {customer.addresses.find((a) => a.isDefault)?.city ?? customer.addresses[0].city}</p>}
                        {otherTickets.length > 0 && <p className="mt-2 text-xs">Also has {otherTickets.length} other ticket{otherTickets.length > 1 ? 's' : ''}.</p>}
                    </section>
                    {ticket.order && (
                        <section className="panel p-4 text-sm">
                            <h2 className="panel-title">Linked order</h2>
                            <Link href={`/support/orders?ref=${ticket.orderRef}`} className="mt-2 inline-block font-mono hover:underline">{ticket.orderRef}</Link>
                            <p className="mt-1 flex items-center gap-2"><StatusLabel status={ticket.order.status} orderLevel /> · {money(ticket.order.total)}</p>
                        </section>
                    )}
                    <section className="panel p-4 text-sm">
                        <h2 className="panel-title">Recent orders</h2>
                        <ul className="mt-2 space-y-1.5">
                            {customer.orders.slice(0, 5).map((o) => (
                                <li key={o.id} className="flex justify-between gap-2"><Link href={`/support/orders?ref=${o.ref}`} className="font-mono hover:underline">{o.ref}</Link><span className="text-ink-3">{money(o.total)}</span></li>
                            ))}
                            {customer.orders.length === 0 && <li className="text-ink-3">No orders</li>}
                        </ul>
                    </section>
                </aside>
            </div>
        </>
    );
}
