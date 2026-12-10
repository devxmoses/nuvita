// Turns sparse per-day rows from a GROUP BY into a dense series, one point per
// day, so a chart never draws a straight line across days that had no sales.
export interface DailyRow {
    day: Date;
    amount: number | bigint | null;
    count: number | bigint;
}

export interface DailyPoint {
    date: string; // YYYY-MM-DD, UTC
    amount: number;
    count: number;
}

export function dailySeries(rows: DailyRow[], days: number, now = new Date()): DailyPoint[] {
    const byDate = new Map(
        rows.map((row) => [row.day.toISOString().slice(0, 10), row]),
    );

    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    start.setUTCDate(start.getUTCDate() - (days - 1));

    return Array.from({ length: days }, (_, i) => {
        const day = new Date(start);
        day.setUTCDate(start.getUTCDate() + i);
        const date = day.toISOString().slice(0, 10);
        const row = byDate.get(date);
        // Postgres SUM/COUNT come back as bigint through the driver
        return { date, amount: Number(row?.amount ?? 0), count: Number(row?.count ?? 0) };
    });
}

export function sinceDays(days: number, now = new Date()): Date {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    start.setUTCDate(start.getUTCDate() - (days - 1));
    return start;
}
