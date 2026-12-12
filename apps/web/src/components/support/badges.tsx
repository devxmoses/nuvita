import type { Ticket, TicketPriority, TicketStatus } from '@/lib/types';

export const STATUS_LABEL: Record<TicketStatus, string> = {
    NEW: 'New', OPEN: 'Open', WAITING_ON_CUSTOMER: 'Waiting on customer', ESCALATED: 'Escalated', RESOLVED: 'Resolved', CLOSED: 'Closed',
};
// customers see the same states, worded from their side
export const CUSTOMER_STATUS_LABEL: Record<TicketStatus, string> = {
    NEW: 'Received', OPEN: 'In progress', WAITING_ON_CUSTOMER: 'Awaiting your reply', ESCALATED: 'With a specialist team', RESOLVED: 'Resolved', CLOSED: 'Closed',
};
const STATUS_TONE: Record<TicketStatus, string> = {
    NEW: 'status-warning', OPEN: 'status-info', WAITING_ON_CUSTOMER: 'status-neutral', ESCALATED: 'status-danger', RESOLVED: 'status-success', CLOSED: 'status-neutral',
};
const PRIORITY_TONE: Record<TicketPriority, string> = { P1: 'badge-danger', P2: 'badge-warning', P3: 'badge-info', P4: 'badge-neutral' };
export const PRIORITY_LABEL: Record<TicketPriority, string> = { P1: 'P1 · Critical', P2: 'P2 · High', P3: 'P3 · Normal', P4: 'P4 · Low' };
export const CATEGORY_LABEL: Record<string, string> = {
    ORDER: 'An order', DELIVERY: 'Delivery', PAYMENT: 'Payment', REFUND: 'Refund', ACCOUNT: 'My account', VENDOR: 'Selling on Nuvita', TECHNICAL: 'Website problem', OTHER: 'Something else',
};
export const TEAM_LABEL: Record<string, string> = {
    ENGINEERING: 'Engineering', PAYMENTS: 'Payments', VENDOR_OPERATIONS: 'Vendor operations', TRUST_AND_SAFETY: 'Trust & safety',
};

export function StatusBadge({ status, customer }: { status: TicketStatus; customer?: boolean }) {
    return <span className={`status ${STATUS_TONE[status]}`}>{(customer ? CUSTOMER_STATUS_LABEL : STATUS_LABEL)[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
    return <span className={`badge ${PRIORITY_TONE[priority]}`}>{priority}</span>;
}

const duration = (minutes: number) => {
    const m = Math.abs(minutes);
    if (m < 60) return `${m}m`;
    if (m < 48 * 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
    return `${Math.floor(m / 1440)}d`;
};

// The first-response clock, as the queue shows it. Never colour alone: the
// state is always spelled out.
export function SlaBadge({ sla }: { sla: Ticket['sla'] }) {
    if (sla.state === 'met') return <span className="badge badge-success">Response met</span>;
    if (sla.state === 'breached') return <span className="badge badge-danger">{sla.minutesLeft !== null ? `Overdue ${duration(sla.minutesLeft)}` : 'Response late'}</span>;
    if (sla.state === 'at_risk') return <span className="badge badge-warning">Due in {duration(sla.minutesLeft ?? 0)}</span>;
    return <span className="badge badge-neutral">Due in {duration(sla.minutesLeft ?? 0)}</span>;
}
