'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { money } from '@/lib/format';
import { useToast } from '../providers';
import type { ProductImage, Variant } from '@/lib/types';

export function VariantsEditor({ productId, variants }: { productId: string; variants: Variant[] }) {
    const router = useRouter();
    const toast = useToast();
    const [draft, setDraft] = useState({ name: '', price: '', stock: '0', sku: '' });
    const run = async (fn: () => Promise<unknown>, message: string) => {
        try { await fn(); toast(message); router.refresh(); } catch (e) { toast((e as Error).message, { tone: 'error' }); }
    };
    return (
        <section className="panel">
            <div className="panel-head"><h2 className="panel-title">Options</h2><span className="text-xs text-ink-3">sizes, flavours, pack sizes - each with its own price and stock</span></div>
            {variants.length > 0 && (
                <table className="table">
                    <thead><tr><th>Option</th><th>SKU</th><th className="num">Price</th><th className="num">Stock</th><th /></tr></thead>
                    <tbody>
                        {variants.map((v) => (
                            <tr key={v.id}>
                                <td>{v.name}{v.isActive === false && <span className="badge badge-neutral ml-2">Hidden</span>}</td>
                                <td className="font-mono text-xs">{v.sku ?? '—'}</td>
                                <td className="num">{money(v.price)}</td>
                                <td className="num">
                                    <input type="number" min={0} defaultValue={v.stock} aria-label={`Stock for ${v.name}`} className="input input-sm w-24 text-right"
                                        onBlur={(e) => { const stock = Number(e.target.value); if (stock !== v.stock) run(() => apiClient(`/variants/${v.id}`, { method: 'PATCH', body: { stock } }), 'Stock updated'); }} />
                                </td>
                                <td className="text-right"><button type="button" className="btn btn-ghost btn-sm text-danger" aria-label={`Delete ${v.name}`}
                                    onClick={() => { if (confirm(`Delete "${v.name}"?`)) run(() => apiClient(`/variants/${v.id}`, { method: 'DELETE' }), 'Option deleted'); }}><Icon name="trash" className="w-4 h-4" /></button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
            <form className="p-4 grid sm:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-end border-t border-line" onSubmit={(e) => {
                e.preventDefault();
                run(() => apiClient(`/products/${productId}/variants`, { method: 'POST', body: { name: draft.name, price: Math.round(Number(draft.price) * 100), stock: Number(draft.stock), sku: draft.sku || undefined } }), 'Option added')
                    .then(() => setDraft({ name: '', price: '', stock: '0', sku: '' }));
            }}>
                <div><label className="field-label" htmlFor="v-name">New option</label><input id="v-name" className="input input-sm" placeholder="25 kg bag" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required /></div>
                <div><label className="field-label" htmlFor="v-price">Price ($)</label><input id="v-price" className="input input-sm" inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} required /></div>
                <div><label className="field-label" htmlFor="v-stock">Stock</label><input id="v-stock" type="number" min={0} className="input input-sm" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} /></div>
                <div><label className="field-label" htmlFor="v-sku">SKU</label><input id="v-sku" className="input input-sm" value={draft.sku} onChange={(e) => setDraft({ ...draft, sku: e.target.value })} /></div>
                <button className="btn btn-secondary btn-sm"><Icon name="plus" className="w-4 h-4" />Add</button>
            </form>
        </section>
    );
}

// Direct-to-bucket upload in three steps: the API signs a PUT for this exact
// file type and size, the browser uploads straight to storage, then the API
// checks the object exists before recording it. File bytes never touch the API.
export function ImagesEditor({ productId, images }: { productId: string; images: ProductImage[] }) {
    const router = useRouter();
    const toast = useToast();
    const [uploading, setUploading] = useState(false);

    const upload = async (file: File) => {
        setUploading(true);
        try {
            const signed = await apiClient<{ uploadUrl: string; key: string; requiredHeaders: Record<string, string> }>(
                `/products/${productId}/images/presign`, { method: 'POST', body: { mimeType: file.type, bytes: file.size } });
            // Content-Length is set by the browser itself; only the type is ours to send
            const put = await fetch(signed.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': signed.requiredHeaders['Content-Type'] } });
            if (!put.ok) throw new Error(`Upload to storage failed (${put.status})`);
            await apiClient(`/products/${productId}/images`, { method: 'POST', body: { key: signed.key, alt: file.name.replace(/\.[^.]+$/, ''), position: images.length } });
            toast('Photo added');
            router.refresh();
        } catch (e) {
            toast((e as Error).message, { tone: 'error' });
        } finally {
            setUploading(false);
        }
    };

    return (
        <section className="panel">
            <div className="panel-head"><h2 className="panel-title">Photos</h2><span className="text-xs text-ink-3">JPEG, PNG, WebP or AVIF, up to 5 MB</span></div>
            <ul className="p-4 grid grid-cols-3 sm:grid-cols-5 gap-3">
                {images.map((image, i) => (
                    <li key={image.id} className="relative aspect-square rounded-lg overflow-hidden bg-sunk border border-line group">
                        {image.url ? <img src={image.url} alt={image.alt ?? ''} className="w-full h-full object-cover" /> : <div className="img-mat w-full h-full" />}
                        {i === 0 && <span className="absolute left-1.5 top-1.5 badge bg-white/95 text-ink">Cover</span>}
                        <button type="button" className="absolute right-1.5 top-1.5 wish-btn !w-7 !h-7 opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Delete photo"
                            onClick={async () => { if (!confirm('Delete this photo?')) return; try { await apiClient(`/product-images/${image.id}`, { method: 'DELETE' }); router.refresh(); } catch (e) { toast((e as Error).message, { tone: 'error' }); } }}>
                            <Icon name="trash" className="w-3.5 h-3.5" />
                        </button>
                    </li>
                ))}
                <li>
                    <label className={`aspect-square rounded-lg border-2 border-dashed border-line-2 grid place-items-center text-center cursor-pointer hover:border-brand hover:text-brand text-ink-3 ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                        <span className="text-xs"><Icon name="upload" className="w-5 h-5 mx-auto mb-1" />{uploading ? 'Uploading…' : 'Add photo'}</span>
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload(file); e.target.value = ''; }} />
                    </label>
                </li>
            </ul>
        </section>
    );
}
