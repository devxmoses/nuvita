'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import type { CategoryFilter, Market, NavCategory } from '@/lib/types';

// Filters are edited as one line per facet - "Dietary: Organic, Vegan, Gluten-free"
// - with the key derived from the label. Simple to type, easy to read back.
const toText = (filters: CategoryFilter[]) => filters.map((f) => `${f.label}: ${f.options.join(', ')}`).join('\n');
const fromText = (text: string, previous: CategoryFilter[]): CategoryFilter[] =>
    text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const colon = line.indexOf(':');
        const label = colon === -1 ? line : line.slice(0, colon);
        const rest = colon === -1 ? '' : line.slice(colon + 1);
        const existing = previous.find((f) => f.label === label.trim());
        return {
            key: existing?.key ?? (label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'filter'),
            label: label.trim(),
            options: rest.split(',').map((o) => o.trim()).filter(Boolean),
        };
    });

export function CatalogueEditor({ markets }: { markets: Market[] }) {
    return (
        <div className="space-y-6">
            {markets.map((m) => (
                <section key={m.id} className="panel">
                    <div className="panel-head">
                        <h2 className="panel-title flex items-center gap-2">{m.name}<span className="text-xs text-ink-3 font-normal">/{m.slug}</span></h2>
                        <span className="text-xs text-ink-3">{m.categories.length} categories</span>
                    </div>
                    <ul className="divide-line">
                        {m.categories.map((c) => <CategoryRow key={c.id} category={c} />)}
                    </ul>
                    <NewCategory marketId={m.id} />
                </section>
            ))}
        </div>
    );
}

function CategoryRow({ category }: { category: NavCategory }) {
    const router = useRouter();
    const toast = useToast();
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(category.name);
    const [description, setDescription] = useState(category.description ?? '');
    const [featured, setFeatured] = useState(category.featured);
    const [filters, setFilters] = useState(toText(category.filters));
    const [sub, setSub] = useState('');
    const save = async () => {
        try {
            await apiClient(`/categories/${category.id}`, { method: 'PATCH', body: { name, description: description || undefined, featured, filters: fromText(filters, category.filters) } });
            toast('Category saved');
            router.refresh();
        } catch (e) { toast((e as Error).message, { tone: 'error' }); }
    };
    return (
        <li className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="font-medium hover:text-brand flex items-center gap-1.5" onClick={() => setOpen(!open)} aria-expanded={open}>
                    <Icon name="chevronRight" className={`w-4 h-4 transition ${open ? 'rotate-90' : ''}`} />{category.name}
                </button>
                {category.featured && <span className="badge badge-brand">In top nav</span>}
                <span className="text-xs text-ink-3">{category.children.length} subcategories · {category.filters.length} filters</span>
            </div>
            {open && (
                <div className="mt-3 pl-6 grid lg:grid-cols-2 gap-4">
                    <div className="space-y-3">
                        <div><label className="field-label" htmlFor={`cn-${category.id}`}>Name</label><input id={`cn-${category.id}`} className="input input-sm" value={name} onChange={(e) => setName(e.target.value)} /></div>
                        <div><label className="field-label" htmlFor={`cd-${category.id}`}>Description</label><textarea id={`cd-${category.id}`} className="textarea" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="switch" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />Show in the top navigation row</label>
                        <div>
                            <p className="field-label">Subcategories</p>
                            <ul className="flex flex-wrap gap-1.5">{category.children.map((s) => <li key={s.id} className="badge badge-neutral">{s.name}</li>)}</ul>
                            <form className="mt-2 flex gap-2" onSubmit={async (e) => {
                                e.preventDefault();
                                try { await apiClient('/categories', { method: 'POST', body: { name: sub, parentId: category.id } }); setSub(''); toast('Subcategory added'); router.refresh(); } catch (err) { toast((err as Error).message, { tone: 'error' }); }
                            }}>
                                <input className="input input-sm" placeholder="New subcategory" aria-label="New subcategory name" value={sub} onChange={(e) => setSub(e.target.value)} required minLength={2} />
                                <button className="btn btn-secondary btn-sm">Add</button>
                            </form>
                        </div>
                    </div>
                    <div>
                        <label className="field-label" htmlFor={`cf-${category.id}`}>Shopper filters</label>
                        <textarea id={`cf-${category.id}`} className="textarea font-mono text-xs" rows={6} value={filters} onChange={(e) => setFilters(e.target.value)} />
                        <p className="field-hint">One filter per line: <span className="font-mono">Label: option, option</span>. Products are tagged with these in the vendor portal.</p>
                        <div className="mt-3 flex justify-end"><button type="button" className="btn btn-primary btn-sm" onClick={save}>Save category</button></div>
                    </div>
                </div>
            )}
        </li>
    );
}

function NewCategory({ marketId }: { marketId: string }) {
    const router = useRouter();
    const toast = useToast();
    const [name, setName] = useState('');
    return (
        <form className="px-4 py-3 border-t border-line flex gap-2" onSubmit={async (e) => {
            e.preventDefault();
            try { await apiClient('/categories', { method: 'POST', body: { name, marketId, position: 99 } }); setName(''); toast('Category created'); router.refresh(); } catch (err) { toast((err as Error).message, { tone: 'error' }); }
        }}>
            <input className="input input-sm max-w-xs" placeholder="New category in this market" aria-label="New category name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
            <button className="btn btn-secondary btn-sm"><Icon name="plus" className="w-4 h-4" />Add category</button>
        </form>
    );
}
