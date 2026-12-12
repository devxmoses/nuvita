'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import { PRIORITY_LABEL, STATUS_LABEL, TEAM_LABEL } from './badges';
import type { Ticket } from '@/lib/types';

interface Macro { id: string; title: string; category: string; body: string }
interface Agent { id: string; name: string }

// Fills the obvious placeholders; anything left in {braces} is for the agent
// to write, and sending is blocked until they have.
function fillMacro(body: string, ticket: Ticket) {
    return body
        .replace(/\{first_name\}/g, ticket.requester.name.split(' ')[0])
        .replace(/\{order_ref\}/g, ticket.orderRef ?? '{order_ref}')
        .replace(/\{request_id\}/g, ticket.requestId ?? '{request_id}');
}

export function ReplyBox({ ticket, macros }: { ticket: Ticket; macros: Macro[] }) {
    const router = useRouter();
    const toast = useToast();
    const [body, setBody] = useState('');
    const [internal, setInternal] = useState(false);
    const [busy, setBusy] = useState(false);
    const placeholders = [...body.matchAll(/\{[a-z_]+\}/g)].map((m) => m[0]);

    return (
        <form className={`panel p-4 space-y-3 ${internal ? 'bg-accent-50/60 border-accent/40' : ''}`} onSubmit={async (e) => {
            e.preventDefault();
            if (!internal && placeholders.length) { toast(`Fill in ${placeholders.join(', ')} before sending`, { tone: 'error' }); return; }
            setBusy(true);
            try {
                await apiClient(`/support/tickets/${ticket.id}/messages`, { method: 'POST', body: { body, internal } });
                setBody('');
                toast(internal ? 'Note added' : 'Reply sent - the customer has been notified');
                router.refresh();
            } catch (err) {
                toast((err as Error).message, { tone: 'error' });
            } finally {
                setBusy(false);
            }
        }}>
            <div className="flex flex-wrap items-center gap-3 justify-between">
                <div className="inline-flex rounded-md border border-line-2 bg-surface p-0.5" role="group" aria-label="Message type">
                    <button type="button" className={`btn btn-sm ${!internal ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setInternal(false)} aria-pressed={!internal}>Reply to customer</button>
                    <button type="button" className={`btn btn-sm ${internal ? 'btn-accent' : 'btn-ghost'}`} onClick={() => setInternal(true)} aria-pressed={internal}>Internal note</button>
                </div>
                {!internal && (
                    <select className="select select-sm w-auto" defaultValue="" aria-label="Insert a canned reply"
                        onChange={(e) => { const m = macros.find((x) => x.id === e.target.value); if (m) setBody(fillMacro(m.body, ticket)); e.target.value = ''; }}>
                        <option value="">Insert canned reply…</option>
                        {macros.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                    </select>
                )}
            </div>
            <label className="sr-only" htmlFor="agent-reply">{internal ? 'Internal note' : 'Reply'}</label>
            <textarea id="agent-reply" className="textarea" rows={7} value={body} onChange={(e) => setBody(e.target.value)} required maxLength={5000}
                placeholder={internal ? 'Only agents see this: findings, what you checked, hand-over notes.' : 'What happened, what we did, what they need to do.'} />
            {!internal && placeholders.length > 0 && <p className="text-xs text-warning">Still to fill in: {placeholders.join(', ')}</p>}
            <div className="flex justify-end"><button className={`btn btn-sm ${internal ? 'btn-accent' : 'btn-primary'}`} aria-busy={busy}>{internal ? 'Add note' : 'Send reply'}</button></div>
        </form>
    );
}

export function TicketControls({ ticket, agents }: { ticket: Ticket; agents: Agent[] }) {
    const router = useRouter();
    const toast = useToast();
    const [escalateTo, setEscalateTo] = useState(ticket.escalatedTo ?? '');
    const update = async (body: Record<string, unknown>, message: string) => {
        try {
            await apiClient(`/support/tickets/${ticket.id}`, { method: 'PATCH', body });
            toast(message);
            router.refresh();
        } catch (err) {
            toast((err as Error).message, { tone: 'error' });
        }
    };
    return (
        <div className="panel p-4 space-y-4 text-sm">
            <div>
                <label className="field-label" htmlFor="tc-status">Status</label>
                <select id="tc-status" className="select select-sm" value={ticket.status} onChange={(e) => update({ status: e.target.value }, 'Status updated')}>
                    {Object.entries(STATUS_LABEL).filter(([v]) => v !== 'ESCALATED').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    {ticket.status === 'ESCALATED' && <option value="ESCALATED">Escalated</option>}
                </select>
            </div>
            <div>
                <label className="field-label" htmlFor="tc-priority">Priority</label>
                <select id="tc-priority" className="select select-sm" value={ticket.priority} onChange={(e) => update({ priority: e.target.value }, 'Priority changed')}>
                    {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <p className="field-hint">Set from the customer&apos;s answer: {ticket.impact.toLowerCase()} × {ticket.category.toLowerCase()}.</p>
            </div>
            <div>
                <label className="field-label" htmlFor="tc-assignee">Assignee</label>
                <select id="tc-assignee" className="select select-sm" value={ticket.assignee?.id ?? ''} onChange={(e) => update({ assigneeId: e.target.value || null }, 'Assignee updated')}>
                    <option value="">Unassigned</option>
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
            </div>
            <div className="border-t border-line pt-4">
                <label className="field-label" htmlFor="tc-escalate">Escalate to</label>
                <div className="flex gap-2">
                    <select id="tc-escalate" className="select select-sm" value={escalateTo} onChange={(e) => setEscalateTo(e.target.value)}>
                        <option value="">Choose a team</option>
                        {Object.entries(TEAM_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={!escalateTo}
                        onClick={() => update({ status: 'ESCALATED', escalatedTo: escalateTo }, `Escalated to ${TEAM_LABEL[escalateTo]}`)}>
                        <Icon name="arrowUp" className="w-4 h-4" />Escalate
                    </button>
                </div>
                <p className="field-hint">Add an internal note with what you ruled out, so the team doesn&apos;t start from zero.</p>
            </div>
        </div>
    );
}
