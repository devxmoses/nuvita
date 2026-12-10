import { commissionRate, DEFAULT_COMMISSION_RATE, settle } from './commission';

describe('commission', () => {
    it('takes commission on items only and passes delivery through to the vendor', () => {
        expect(settle(10000, 499, 0.12)).toEqual({ rate: 0.12, commission: 1200, payout: 8800 + 499 });
    });

    it('rounds the commission to the cent and keeps the parts adding up', () => {
        const { commission, payout } = settle(999, 0, 0.125);
        expect(commission).toBe(125);
        expect(commission + payout).toBe(999);
    });

    it("prefers the vendor's own rate, then the configured one, then the default", () => {
        expect(commissionRate(0.08, '0.15')).toBe(0.08);
        expect(commissionRate(0, '0.15')).toBe(0);
        expect(commissionRate(null, '0.15')).toBe(0.15);
        expect(commissionRate(null, 'nonsense')).toBe(DEFAULT_COMMISSION_RATE);
        expect(commissionRate(undefined, undefined)).toBe(DEFAULT_COMMISSION_RATE);
    });
});
