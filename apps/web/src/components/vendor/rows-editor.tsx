'use client';

import { Icon } from '../icon';

// Edits a two-column table (label, value), the shape every kind-specific
// section uses: nutrition rows, guaranteed analysis, feeding rates, dosage...
export function RowsEditor({ label, rows, onChange, heads = ['Label', 'Value'] }: {
    label: string; rows: [string, string][]; onChange: (rows: [string, string][]) => void; heads?: [string, string];
}) {
    const set = (i: number, col: 0 | 1, value: string) => onChange(rows.map((r, j) => (j === i ? (col === 0 ? [value, r[1]] : [r[0], value]) : r)));
    return (
        <fieldset className="space-y-2">
            <legend className="field-label">{label}</legend>
            {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                    <input className="input input-sm" aria-label={`${heads[0]} ${i + 1}`} placeholder={heads[0]} value={row[0]} onChange={(e) => set(i, 0, e.target.value)} />
                    <input className="input input-sm" aria-label={`${heads[1]} ${i + 1}`} placeholder={heads[1]} value={row[1]} onChange={(e) => set(i, 1, e.target.value)} />
                    <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Remove row" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Icon name="x" className="w-4 h-4" /></button>
                </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...rows, ['', '']])}><Icon name="plus" className="w-4 h-4" />Add row</button>
        </fieldset>
    );
}
