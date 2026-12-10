'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icon } from '../icon';
import { RowsEditor } from './rows-editor';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import type { Market, ProductDetails, ProductKind, Rows } from '@/lib/types';

const KINDS: [ProductKind, string][] = [
    ['GENERAL', 'General'], ['FOOD', 'Food'], ['BEVERAGE', 'Beverage'], ['SUPPLEMENT', 'Supplement'], ['WELLNESS', 'Personal wellness'],
    ['PETFOOD', 'Pet food'], ['PET', 'Pet supplies'], ['FEED', 'Livestock feed'], ['VET', 'Veterinary'], ['AGRI', 'Agricultural input'],
    ['EQUIPMENT', 'Equipment'], ['LIVE', 'Live animals'],
];
const SEGMENTS = [['HUMAN', 'People'], ['PET', 'Pets'], ['LIVESTOCK', 'Livestock'], ['POULTRY', 'Poultry'], ['AQUACULTURE', 'Aquaculture']] as const;

// which detail tables each kind shows on the product page, and their headings
const TABLES: Partial<Record<ProductKind, { key: 'analysis' | 'feeding' | 'dosage' | 'withdrawal' | 'application' | 'stocking'; label: string; heads: [string, string] }[]>> = {
    PETFOOD: [{ key: 'analysis', label: 'Guaranteed analysis', heads: ['Nutrient', 'Value'] }, { key: 'feeding', label: 'Feeding guide', heads: ['Body weight', 'Daily amount'] }],
    FEED: [{ key: 'analysis', label: 'Analytical constituents', heads: ['Nutrient', 'Value'] }, { key: 'feeding', label: 'Feeding rates', heads: ['Animal / stage', 'Rate'] }],
    VET: [{ key: 'dosage', label: 'Dosage & administration', heads: ['', ''] }, { key: 'withdrawal', label: 'Withdrawal periods', heads: ['Product', 'Withdrawal'] }],
    AGRI: [{ key: 'application', label: 'Application rates', heads: ['Crop / use', 'Rate'] }],
    LIVE: [{ key: 'stocking', label: 'Care & stocking guide', heads: ['Need', 'Recommendation'] }],
};
const TEXTS: Partial<Record<ProductKind, ('ingredients' | 'allergens' | 'composition' | 'usage' | 'warnings')[]>> = {
    FOOD: ['ingredients', 'allergens'], BEVERAGE: ['ingredients'], SUPPLEMENT: ['ingredients', 'usage', 'warnings'], WELLNESS: ['ingredients', 'usage'],
    PETFOOD: ['composition'], FEED: ['composition', 'warnings'], VET: ['composition', 'warnings'], AGRI: ['composition', 'warnings'],
    EQUIPMENT: ['usage'], LIVE: ['warnings'],
};

export interface EditableProduct {
    id?: string;
    name: string; brand: string | null; description: string | null; categoryId: string | null; kind: ProductKind;
    price: number; compareAtPrice: number | null; unit: string | null; stock: number; isActive: boolean;
    badges: string[]; segments: string[]; requiresPrescription: boolean; coldChain: boolean;
    attributes: Record<string, string[]>; details: ProductDetails | null;
}

const dollars = (cents: number | null | undefined) => (cents === null || cents === undefined ? '' : (cents / 100).toFixed(2));
const cents = (value: string) => (value.trim() === '' ? null : Math.round(Number(value) * 100));

export function ProductEditor({ vendorId, markets, product }: { vendorId: string; markets: Market[]; product?: EditableProduct }) {
    const router = useRouter();
    const toast = useToast();
    const [p, setP] = useState<EditableProduct>(product ?? {
        name: '', brand: '', description: '', categoryId: null, kind: 'GENERAL', price: 0, compareAtPrice: null, unit: '',
        stock: 0, isActive: true, badges: [], segments: [], requiresPrescription: false, coldChain: false, attributes: {}, details: {},
    });
    const [price, setPrice] = useState(dollars(product?.price));
    const [compareAt, setCompareAt] = useState(dollars(product?.compareAtPrice));
    const [specs, setSpecs] = useState<Rows>(Object.entries(product?.details?.specs ?? {}));
    const [details, setDetails] = useState<ProductDetails>(product?.details ?? {});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    // categories flattened with their market and parent, for the picker and to
    // find which contextual filters (Dietary, Life stage...) apply
    const categories = useMemo(() => markets.flatMap((m) => m.categories.flatMap((c) => [
        { id: c.id, label: `${m.name} › ${c.name}`, filters: c.filters },
        ...c.children.map((s) => ({ id: s.id, label: `${m.name} › ${c.name} › ${s.name}`, filters: c.filters })),
    ])), [markets]);
    const filters = categories.find((c) => c.id === p.categoryId)?.filters ?? [];

    const set = <K extends keyof EditableProduct>(key: K, value: EditableProduct[K]) => setP({ ...p, [key]: value });
    const toggleAttr = (key: string, option: string) => {
        const current = p.attributes[key] ?? [];
        const next = current.includes(option) ? current.filter((o) => o !== option) : [...current, option];
        const attributes = { ...p.attributes, [key]: next };
        if (!next.length) delete attributes[key];
        set('attributes', attributes);
    };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const priceCents = cents(price);
        if (!p.name.trim() || priceCents === null) { setError('A product needs a name and a price.'); return; }
        if (!p.segments.length) { setError('Choose at least one audience, or shoppers browsing by audience will never see it.'); return; }
        const cleanDetails: ProductDetails = { ...details, specs: Object.fromEntries(specs.filter(([k, v]) => k.trim() && v.trim())) };
        for (const key of ['analysis', 'feeding', 'dosage', 'withdrawal', 'application', 'stocking'] as const) {
            const rows = cleanDetails[key];
            if (rows) cleanDetails[key] = rows.filter(([k, v]) => k.trim() && v.trim());
        }
        const body = {
            name: p.name.trim(), brand: p.brand?.trim() || undefined, description: p.description?.trim() || undefined,
            categoryId: p.categoryId || undefined, kind: p.kind, price: priceCents,
            compareAtPrice: cents(compareAt) ?? undefined, unit: p.unit?.trim() || undefined, stock: p.stock, isActive: p.isActive,
            badges: p.badges, segments: p.segments, requiresPrescription: p.requiresPrescription, coldChain: p.coldChain,
            attributes: p.attributes, details: cleanDetails,
        };
        setSaving(true);
        try {
            if (p.id) {
                await apiClient(`/products/${p.id}`, { method: 'PATCH', body });
                toast('Product saved');
                router.refresh();
            } else {
                const created = await apiClient<{ id: string }>('/products', { method: 'POST', body: { ...body, vendorId } });
                toast('Product created - add photos and options next');
                router.push(`/vendor/products/${created.id}`);
            }
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={save} className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
            <div className="space-y-6">
                <section className="panel p-5 space-y-4">
                    <h2 className="panel-title">Basics</h2>
                    <div><label className="field-label" htmlFor="pe-name">Name</label><input id="pe-name" className="input" value={p.name} onChange={(e) => set('name', e.target.value)} required /></div>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div><label className="field-label" htmlFor="pe-brand">Brand</label><input id="pe-brand" className="input" value={p.brand ?? ''} onChange={(e) => set('brand', e.target.value)} /></div>
                        <div><label className="field-label" htmlFor="pe-unit">Sold per</label><input id="pe-unit" className="input" placeholder="bag, box, 6 × 330 ml" value={p.unit ?? ''} onChange={(e) => set('unit', e.target.value)} /></div>
                    </div>
                    <div><label className="field-label" htmlFor="pe-desc">Description</label><textarea id="pe-desc" className="textarea" rows={4} value={p.description ?? ''} onChange={(e) => set('description', e.target.value)} /></div>
                </section>

                <section className="panel p-5 space-y-4">
                    <h2 className="panel-title">Where it is listed</h2>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                            <label className="field-label" htmlFor="pe-cat">Category</label>
                            <select id="pe-cat" className="select" value={p.categoryId ?? ''} onChange={(e) => setP({ ...p, categoryId: e.target.value || null, attributes: {} })}>
                                <option value="">Uncategorised</option>
                                {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="field-label" htmlFor="pe-kind">Product type</label>
                            <select id="pe-kind" className="select" value={p.kind} onChange={(e) => set('kind', e.target.value as ProductKind)}>
                                {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                            <p className="field-hint">Decides which sections the product page shows.</p>
                        </div>
                    </div>
                    <fieldset>
                        <legend className="field-label">Who it is for</legend>
                        <div className="flex flex-wrap gap-2">
                            {SEGMENTS.map(([value, label]) => (
                                <label key={value} className={`chip cursor-pointer ${p.segments.includes(value) ? 'is-active' : ''}`}>
                                    <input type="checkbox" className="sr-only" checked={p.segments.includes(value)} onChange={() => set('segments', p.segments.includes(value) ? p.segments.filter((s) => s !== value) : [...p.segments, value])} />{label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    {filters.map((f) => (
                        <fieldset key={f.key}>
                            <legend className="field-label">{f.label}</legend>
                            <div className="flex flex-wrap gap-2">
                                {f.options.map((option) => {
                                    const on = (p.attributes[f.key] ?? []).includes(option);
                                    return <label key={option} className={`chip cursor-pointer ${on ? 'is-active' : ''}`}><input type="checkbox" className="sr-only" checked={on} onChange={() => toggleAttr(f.key, option)} />{option}</label>;
                                })}
                            </div>
                        </fieldset>
                    ))}
                    {p.categoryId && filters.length === 0 && <p className="text-xs text-ink-3">This category has no filters of its own.</p>}
                </section>

                <section className="panel p-5 space-y-4">
                    <h2 className="panel-title">Product page details</h2>
                    {(TEXTS[p.kind] ?? []).map((key) => (
                        <div key={key}>
                            <label className="field-label capitalize" htmlFor={`pe-${key}`}>{key === 'usage' ? 'Directions / how to use' : key}</label>
                            <textarea id={`pe-${key}`} className="textarea" rows={2} value={(details[key] as string) ?? ''} onChange={(e) => setDetails({ ...details, [key]: e.target.value || undefined })} />
                        </div>
                    ))}
                    {(TABLES[p.kind] ?? []).map((t) => (
                        <RowsEditor key={t.key} label={t.label} heads={t.heads} rows={(details[t.key] as Rows) ?? []} onChange={(rows) => setDetails({ ...details, [t.key]: rows })} />
                    ))}
                    {(p.kind === 'FOOD' || p.kind === 'BEVERAGE' || p.kind === 'SUPPLEMENT') && (
                        <div className="space-y-2">
                            <label className="field-label" htmlFor="pe-per">Nutrition per</label>
                            <input id="pe-per" className="input input-sm max-w-xs" placeholder="100 g" value={details.nutrition?.per ?? ''} onChange={(e) => setDetails({ ...details, nutrition: { per: e.target.value, rows: details.nutrition?.rows ?? [] } })} />
                            <RowsEditor label="Nutrition" heads={['Nutrient', 'Amount']} rows={details.nutrition?.rows ?? []} onChange={(rows) => setDetails({ ...details, nutrition: { per: details.nutrition?.per ?? '', rows } })} />
                        </div>
                    )}
                    <RowsEditor label="Specifications" heads={['Property', 'Value']} rows={specs} onChange={setSpecs} />
                </section>
            </div>

            <aside className="space-y-6 xl:sticky xl:top-20">
                <section className="panel p-5 space-y-4">
                    <h2 className="panel-title">Price & stock</h2>
                    <div className="grid grid-cols-2 gap-3">
                        <div><label className="field-label" htmlFor="pe-price">Price ($)</label><input id="pe-price" className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} required /></div>
                        <div><label className="field-label" htmlFor="pe-was">Was ($)</label><input id="pe-was" className="input" inputMode="decimal" value={compareAt} onChange={(e) => setCompareAt(e.target.value)} placeholder="on offer" /></div>
                    </div>
                    <div><label className="field-label" htmlFor="pe-stock">Stock</label><input id="pe-stock" type="number" min={0} className="input" value={p.stock} onChange={(e) => set('stock', Math.max(0, Number(e.target.value)))} /><p className="field-hint">Products with options keep stock per option instead.</p></div>
                    <div><label className="field-label" htmlFor="pe-badges">Badges</label><input id="pe-badges" className="input" value={p.badges.join(', ')} onChange={(e) => set('badges', e.target.value.split(',').map((b) => b.trim()).filter(Boolean).slice(0, 6))} placeholder="Organic, Bestseller" /></div>
                    <label className="flex items-center justify-between text-sm"><span>Prescription only (Rx)</span><input type="checkbox" className="switch" checked={p.requiresPrescription} onChange={(e) => set('requiresPrescription', e.target.checked)} /></label>
                    <label className="flex items-center justify-between text-sm"><span>Ships cold-chain</span><input type="checkbox" className="switch" checked={p.coldChain} onChange={(e) => set('coldChain', e.target.checked)} /></label>
                    <label className="flex items-center justify-between text-sm"><span>Listed for sale</span><input type="checkbox" className="switch" checked={p.isActive} onChange={(e) => set('isActive', e.target.checked)} /></label>
                </section>
                {error && <p role="alert" className="p-3 rounded-md bg-danger-50 text-sm text-danger flex gap-2"><Icon name="alert" className="w-4 h-4 flex-none mt-0.5" />{error}</p>}
                <button className="btn btn-primary btn-lg w-full" aria-busy={saving}>{p.id ? 'Save changes' : 'Create product'}</button>
            </aside>
        </form>
    );
}
