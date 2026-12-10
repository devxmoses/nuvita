import { money } from '@/lib/format';
import type { DailyPoint } from '@/lib/types';

// Small, dependency-free SVG charts with one axis and a table fallback for
// screen readers - the prototype's KF.dash charts.

export function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
    return (
        <div className="panel p-4">
            <p className="text-xs text-ink-3">{label}</p>
            <p className="mt-1.5 text-2xl font-semibold tabular tracking-tight">{value}</p>
            {hint && <p className="mt-1 text-2xs text-ink-3">{hint}</p>}
        </div>
    );
}

export function AreaChart({ series, label }: { series: DailyPoint[]; label: string }) {
    const W = 720, H = 220, P = { l: 52, r: 12, t: 12, b: 28 };
    const max = Math.max(1, ...series.map((p) => p.amount));
    const nice = Math.pow(10, Math.floor(Math.log10(max)));
    const top = Math.ceil(max / nice) * nice;
    const x = (i: number) => P.l + (i / Math.max(1, series.length - 1)) * (W - P.l - P.r);
    const y = (v: number) => P.t + (1 - v / top) * (H - P.t - P.b);
    const line = series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.amount).toFixed(1)}`).join('');
    const area = `${line}L${x(series.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
    const ticks = [0, 0.5, 1].map((f) => f * top);

    return (
        <figure>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={label}>
                <defs>
                    <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand)" stopOpacity=".22" />
                        <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
                    </linearGradient>
                </defs>
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                        <text x={P.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--ink-3)">{money(t).replace('.00', '')}</text>
                    </g>
                ))}
                <path d={area} fill="url(#area-fill)" />
                <path d={line} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" />
                {series.map((p, i) => (
                    <g key={p.date}>
                        <circle cx={x(i)} cy={y(p.amount)} r="10" fill="transparent"><title>{`${p.date}: ${money(p.amount)} from ${p.count} orders`}</title></circle>
                        {(i === 0 || i === series.length - 1 || (i % 7 === 0 && series.length - 1 - i >= 4)) && (
                            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--ink-3)">{new Date(p.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</text>
                        )}
                    </g>
                ))}
            </svg>
            <details className="mt-2 text-xs text-ink-3">
                <summary className="cursor-pointer">Show as table</summary>
                <table className="table mt-2"><thead><tr><th>Date</th><th className="num">Revenue</th><th className="num">Orders</th></tr></thead>
                    <tbody>{series.filter((p) => p.count).map((p) => <tr key={p.date}><td>{p.date}</td><td className="num">{money(p.amount)}</td><td className="num">{p.count}</td></tr>)}</tbody>
                </table>
            </details>
        </figure>
    );
}

export function HBars({ rows, format = (n) => String(n) }: { rows: { label: string; value: number }[]; format?: (n: number) => string }) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return (
        <ul className="space-y-3">
            {rows.map((r) => (
                <li key={r.label}>
                    <div className="flex justify-between text-sm gap-3"><span className="truncate">{r.label}</span><span className="tabular text-ink-2 flex-none">{format(r.value)}</span></div>
                    <div className="mt-1 h-2 rounded-full bg-sunk overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} /></div>
                </li>
            ))}
        </ul>
    );
}
