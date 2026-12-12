import { derivePriority, firstResponseDue, slaState, ticketRef } from './sla';

describe('support priority and SLA', () => {
    it('makes a blocked payment problem the most urgent, and a product question the least', () => {
        expect(derivePriority('PAYMENT', 'BLOCKED')).toBe('P1');
        expect(derivePriority('ACCOUNT', 'BLOCKED')).toBe('P1');
        expect(derivePriority('DELIVERY', 'BLOCKED')).toBe('P2');
        expect(derivePriority('DELIVERY', 'DEGRADED')).toBe('P2');
        expect(derivePriority('TECHNICAL', 'DEGRADED')).toBe('P3');
        expect(derivePriority('REFUND', 'QUESTION')).toBe('P3');
        expect(derivePriority('OTHER', 'QUESTION')).toBe('P4');
    });

    it('sets the first-response target from the priority', () => {
        const from = new Date('2026-12-12T09:00:00Z');
        expect(firstResponseDue('P1', from).toISOString()).toBe('2026-12-12T10:00:00.000Z');
        expect(firstResponseDue('P4', from).toISOString()).toBe('2026-12-15T09:00:00.000Z');
    });

    it('reports on track, at risk in the last quarter, and breached after the target', () => {
        const created = new Date('2026-12-12T09:00:00Z');
        const ticket = { priority: 'P2' as const, createdAt: created, firstResponseDueAt: new Date('2026-12-12T13:00:00Z'), firstRespondedAt: null };
        expect(slaState(ticket, new Date('2026-12-12T10:00:00Z')).state).toBe('on_track');
        expect(slaState(ticket, new Date('2026-12-12T12:30:00Z')).state).toBe('at_risk');
        expect(slaState(ticket, new Date('2026-12-12T13:05:00Z'))).toEqual({ state: 'breached', minutesLeft: -5 });
    });

    it('judges an answered ticket by when it was answered, not by now', () => {
        const base = { priority: 'P3' as const, createdAt: new Date(0), firstResponseDueAt: new Date(10_000) };
        expect(slaState({ ...base, firstRespondedAt: new Date(5_000) }).state).toBe('met');
        expect(slaState({ ...base, firstRespondedAt: new Date(20_000) }).state).toBe('breached');
    });

    it('formats the customer-facing reference', () => {
        expect(ticketRef(1042)).toBe('SUP-1042');
    });
});
