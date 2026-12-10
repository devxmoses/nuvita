'use client';

import { useState } from 'react';
import { Icon } from '../icon';
import { QtyStepper } from '../qty-stepper';
import { WishButton } from '../product-actions';
import { useAddToCart, useRecentlyViewed } from '@/lib/hooks';
import { discountPct, money } from '@/lib/format';
import type { ProductDetails, Variant } from '@/lib/types';

interface Props {
    product: {
        id: string; name: string; price: number; compareAtPrice: number | null; stock: number; unit: string | null;
        variants: Variant[]; requiresPrescription: boolean; coldChain: boolean; isActive: boolean;
    };
    details: ProductDetails | null;
}

export function BuyBox({ product, details }: Props) {
    useRecentlyViewed(product.id);
    const add = useAddToCart();
    const [variantId, setVariantId] = useState(product.variants.find((v) => v.stock > 0)?.id ?? product.variants[0]?.id);
    const [quantity, setQuantity] = useState(1);
    const variant = product.variants.find((v) => v.id === variantId);
    const unitPrice = variant?.price ?? product.price;
    const stock = variant ? variant.stock : product.stock;
    const off = variant ? 0 : discountPct(product.price, product.compareAtPrice);

    // the vendor's volume discount tiers, shown so a buyer can see the break
    // points; the price charged is still the server's list price
    const tier = details?.bulk?.filter((t) => quantity >= t.min).sort((a, b) => b.min - a.min)[0];

    return (
        <div className="space-y-5">
            <div className="flex items-baseline gap-3">
                <span className="text-3xl font-semibold tabular">{money(unitPrice)}</span>
                {off > 0 && product.compareAtPrice && <><span className="price-was price">{money(product.compareAtPrice)}</span><span className="badge badge-deal">Save {off}%</span></>}
                {product.unit && <span className="text-sm text-ink-3">per {product.unit}</span>}
            </div>

            {product.variants.length > 0 && (
                <fieldset>
                    <legend className="field-label">Option</legend>
                    <div className="flex flex-wrap gap-2">
                        {product.variants.map((v) => (
                            <label key={v.id} className={`chip cursor-pointer ${v.id === variantId ? 'is-active' : ''} ${v.stock <= 0 ? 'opacity-50 line-through' : ''}`}>
                                <input type="radio" name="variant" value={v.id} checked={v.id === variantId} onChange={() => setVariantId(v.id)} className="sr-only" disabled={v.stock <= 0} />
                                {v.name}{product.variants.some((x) => x.price !== v.price) && <span className="opacity-70 tabular">· {money(v.price)}</span>}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}

            {details?.bulk && details.bulk.length > 0 && (
                <div className="rounded-lg border border-line bg-sunk/50 p-3 text-sm">
                    <p className="font-semibold flex items-center gap-1.5"><Icon name="percent" className="w-4 h-4 text-accent-700" />Volume pricing</p>
                    <ul className="mt-1 text-ink-2 space-y-0.5">
                        {details.bulk.map((t) => <li key={t.min} className={tier?.min === t.min ? 'font-semibold text-ink' : ''}>{t.min}+ units: {Math.round(t.off * 100)}% off, arranged with the vendor</li>)}
                    </ul>
                </div>
            )}

            <p className={`text-sm font-medium flex items-center gap-1.5 ${stock > 0 ? (stock <= 5 ? 'text-warning' : 'text-success') : 'text-danger'}`}>
                <span className="status" />{stock > 0 ? (stock <= 5 ? `Only ${stock} left` : 'In stock') : 'Out of stock'}
                {details?.restock && stock <= 0 && <span className="text-ink-3 font-normal">· restocking {details.restock}</span>}
            </p>

            {product.requiresPrescription && (
                <div className="flex gap-3 p-4 rounded-lg bg-info-50 text-sm">
                    <Icon name="rx" className="w-5 h-5 text-info flex-none" />
                    <p className="text-ink leading-relaxed"><b>Prescription only.</b> After you order, the vendor&apos;s pharmacist confirms the prescription with your vet before dispatch.</p>
                </div>
            )}

            <div className="flex items-center gap-3">
                <QtyStepper value={quantity} label={product.name} max={Math.max(stock, 1)} onChange={(q) => setQuantity(Math.max(1, q))} />
                <button type="button" className="btn btn-primary btn-lg flex-1" disabled={stock <= 0 || !product.isActive} aria-busy={add.isPending}
                    onClick={() => add.mutate({ productId: product.id, variantId, quantity, name: product.name })}>
                    <Icon name="cart" />Add to cart · {money(unitPrice * quantity)}
                </button>
                <WishButton productId={product.id} name={product.name} className="!w-12 !h-12 border border-line-2 flex-none" />
            </div>

            <ul className="grid sm:grid-cols-2 gap-2 text-sm text-ink-2">
                <li className="flex items-center gap-2"><Icon name="truck" className="w-4 h-4 text-brand" />{details?.freight ? 'Freight delivery with tail-lift' : 'Delivery priced at checkout'}</li>
                {product.coldChain && <li className="flex items-center gap-2"><Icon name="snow" className="w-4 h-4 text-info" />Ships cold-chain</li>}
                <li className="flex items-center gap-2"><Icon name="refresh" className="w-4 h-4 text-brand" />{details?.live ? 'Live animals: not returnable' : '30-day returns on unopened items'}</li>
                <li className="flex items-center gap-2"><Icon name="lock" className="w-4 h-4 text-brand" />Secure checkout</li>
            </ul>
        </div>
    );
}
