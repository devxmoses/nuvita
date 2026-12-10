import { dailySeries, sinceDays } from './daily-series';

describe('dailySeries', () => {
    const NOW = new Date('2026-12-10T15:00:00Z');

    it('fills the days that had no rows with zeros', () => {
        const series = dailySeries(
            [{ day: new Date('2026-12-09T00:00:00Z'), amount: BigInt(4500), count: BigInt(2) }],
            3,
            NOW,
        );

        expect(series).toEqual([
            { date: '2026-12-08', amount: 0, count: 0 },
            { date: '2026-12-09', amount: 4500, count: 2 },
            { date: '2026-12-10', amount: 0, count: 0 },
        ]);
    });

    it('starts the window at midnight UTC, days-1 days ago', () => {
        expect(sinceDays(30, NOW).toISOString()).toBe('2026-11-11T00:00:00.000Z');
    });
});
