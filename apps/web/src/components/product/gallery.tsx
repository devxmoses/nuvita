'use client';

import { useState } from 'react';
import type { ProductImage } from '@/lib/types';

export function Gallery({ images, name }: { images: ProductImage[]; name: string }) {
    const [index, setIndex] = useState(0);
    const shown = images.filter((i) => i.url);
    const current = shown[index];
    return (
        <section aria-label="Product images" className="lg:sticky lg:top-[150px]">
            <div className="relative aspect-square rounded-xl overflow-hidden bg-sunk border border-line">
                {current?.url ? <img src={current.url} alt={current.alt ?? name} className="w-full h-full object-cover" /> : <div className="img-mat w-full h-full" />}
            </div>
            {shown.length > 1 && (
                <ul className="mt-3 flex gap-2" aria-label="Choose image">
                    {shown.map((image, i) => (
                        <li key={image.id}>
                            <button type="button" onClick={() => setIndex(i)} aria-label={`Image ${i + 1} of ${shown.length}`} aria-current={i === index}
                                className={`w-16 h-16 rounded-md overflow-hidden border-2 ${i === index ? 'border-brand' : 'border-transparent opacity-75 hover:opacity-100'}`}>
                                <img src={image.url!} alt="" className="w-full h-full object-cover" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
