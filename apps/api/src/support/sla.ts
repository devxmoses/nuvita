import { TicketCategory, TicketImpact, TicketPriority } from '../../generated/prisma/enums';

// Priority = impact × urgency. The customer tells us the impact ("is this
// stopping you?"); the category carries the urgency, because money and access
// problems get worse by the hour while a product question does not.
const URGENT: TicketCategory[] = ['PAYMENT', 'REFUND', 'ACCOUNT'];
const TIME_SENSITIVE: TicketCategory[] = ['ORDER', 'DELIVERY'];

export function derivePriority(category: TicketCategory, impact: TicketImpact): TicketPriority {
    if (impact === 'BLOCKED') return URGENT.includes(category) ? 'P1' : 'P2';
    if (impact === 'DEGRADED') return URGENT.includes(category) || TIME_SENSITIVE.includes(category) ? 'P2' : 'P3';
    return URGENT.includes(category) ? 'P3' : 'P4';
}

// First-response targets. Kept in code next to the priority rule so the policy
// and its enforcement cannot drift apart; technical-support/sla-and-priority.md
// describes the same table for people.
export const FIRST_RESPONSE_MINUTES: Record<TicketPriority, number> = {
    P1: 60,
    P2: 4 * 60,
    P3: 24 * 60,
    P4: 72 * 60,
};

export function firstResponseDue(priority: TicketPriority, from = new Date()): Date {
    return new Date(from.getTime() + FIRST_RESPONSE_MINUTES[priority] * 60_000);
}

export type SlaState = 'met' | 'on_track' | 'at_risk' | 'breached';

// What the queue's SLA badge shows. "At risk" is the last quarter of the window,
// so an agent sees it coming instead of finding out afterwards.
export function slaState(
    ticket: { priority: TicketPriority; firstResponseDueAt: Date; firstRespondedAt: Date | null; createdAt: Date },
    now = new Date(),
): { state: SlaState; minutesLeft: number | null } {
    if (ticket.firstRespondedAt) {
        return { state: ticket.firstRespondedAt <= ticket.firstResponseDueAt ? 'met' : 'breached', minutesLeft: null };
    }
    const left = Math.round((ticket.firstResponseDueAt.getTime() - now.getTime()) / 60_000);
    if (left < 0) return { state: 'breached', minutesLeft: left };
    return { state: left <= FIRST_RESPONSE_MINUTES[ticket.priority] / 4 ? 'at_risk' : 'on_track', minutesLeft: left };
}

export const ticketRef = (number: number) => `SUP-${number}`;
