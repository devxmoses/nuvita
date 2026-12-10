'use client';

import { Icon } from './icon';

export function QtyStepper({ value, onChange, label, max = 99, disabled }: {
    value: number; onChange: (value: number) => void; label: string; max?: number; disabled?: boolean;
}) {
    return (
        <div className="inline-flex items-center h-8 rounded-md border border-line-2 bg-surface" role="group" aria-label={`Quantity of ${label}`}>
            <button type="button" className="w-8 h-full grid place-items-center text-ink-2 hover:text-ink disabled:opacity-40"
                onClick={() => onChange(value - 1)} disabled={disabled} aria-label={value === 1 ? `Remove ${label}` : 'Decrease quantity'}>
                <Icon name={value === 1 ? 'trash' : 'minus'} className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center text-sm font-semibold tabular" aria-live="polite">{value}</span>
            <button type="button" className="w-8 h-full grid place-items-center text-ink-2 hover:text-ink disabled:opacity-40"
                onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Increase quantity">
                <Icon name="plus" className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}
