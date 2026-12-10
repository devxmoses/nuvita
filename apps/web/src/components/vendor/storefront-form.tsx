'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import type { Vendor } from '@/lib/types';

export function StorefrontForm({ vendor }: { vendor: Vendor }) {
    const router = useRouter();
    const toast = useToast();
    const [v, setV] = useState({
        name: vendor.name, tagline: vendor.tagline ?? '', city: vendor.city ?? '', description: vendor.description ?? '',
        coverImageUrl: vendor.coverImageUrl ?? '', brandColor: vendor.brandColor ?? '#1f4d3a',
    });
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);

    const uploadLogo = async (file: File) => {
        setUploading(true);
        try {
            const signed = await apiClient<{ uploadUrl: string; key: string; requiredHeaders: Record<string, string> }>(`/vendors/${vendor.id}/logo/presign`, { method: 'POST', body: { mimeType: file.type, bytes: file.size } });
            const put = await fetch(signed.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': signed.requiredHeaders['Content-Type'] } });
            if (!put.ok) throw new Error(`Upload to storage failed (${put.status})`);
            await apiClient(`/vendors/${vendor.id}/logo`, { method: 'PUT', body: { key: signed.key } });
            toast('Logo updated');
            router.refresh();
        } catch (e) {
            toast((e as Error).message, { tone: 'error' });
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
            <form className="panel p-5 grid sm:grid-cols-2 gap-4" onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                    await apiClient(`/vendors/${vendor.id}`, { method: 'PATCH', body: { ...v, coverImageUrl: v.coverImageUrl || undefined } });
                    toast('Storefront saved');
                    router.refresh();
                } catch (err) {
                    toast((err as Error).message, { tone: 'error' });
                } finally {
                    setSaving(false);
                }
            }}>
                <div><label className="field-label" htmlFor="s-name">Name</label><input id="s-name" className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required /></div>
                <div><label className="field-label" htmlFor="s-city">City</label><input id="s-city" className="input" value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} /></div>
                <div className="sm:col-span-2"><label className="field-label" htmlFor="s-tag">Tagline</label><input id="s-tag" className="input" maxLength={140} value={v.tagline} onChange={(e) => setV({ ...v, tagline: e.target.value })} /></div>
                <div className="sm:col-span-2"><label className="field-label" htmlFor="s-desc">About</label><textarea id="s-desc" className="textarea" rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></div>
                <div><label className="field-label" htmlFor="s-cover">Cover image URL</label><input id="s-cover" type="url" className="input" value={v.coverImageUrl} onChange={(e) => setV({ ...v, coverImageUrl: e.target.value })} /></div>
                <div><label className="field-label" htmlFor="s-color">Brand colour</label><div className="flex gap-2"><input id="s-color" type="color" className="h-[42px] w-14 rounded-md border border-line-2" value={v.brandColor} onChange={(e) => setV({ ...v, brandColor: e.target.value })} /><input aria-label="Brand colour hex" className="input" value={v.brandColor} onChange={(e) => setV({ ...v, brandColor: e.target.value })} /></div></div>
                <div className="sm:col-span-2 flex justify-end"><button className="btn btn-primary" aria-busy={saving}>Save storefront</button></div>
            </form>
            <aside className="space-y-4">
                <div className="panel overflow-hidden">
                    <div className="h-24 bg-sunk">{v.coverImageUrl && <img src={v.coverImageUrl} alt="" className="w-full h-full object-cover" />}</div>
                    <div className="p-4 -mt-10 relative">
                        {vendor.logoUrl
                            ? <img src={vendor.logoUrl} alt="" className="w-16 h-16 rounded-xl border-4 border-surface object-cover bg-surface" />
                            : <span className="w-16 h-16 rounded-xl border-4 border-surface grid place-items-center text-white font-display text-2xl" style={{ background: v.brandColor }}>{v.name.charAt(0)}</span>}
                        <p className="mt-2 font-semibold">{v.name}</p>
                        <p className="text-sm text-ink-3">{v.tagline}</p>
                    </div>
                </div>
                <label className={`btn btn-secondary w-full cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                    <Icon name="upload" className="w-4 h-4" />{uploading ? 'Uploading…' : 'Upload logo'}
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ''; }} />
                </label>
            </aside>
        </div>
    );
}
