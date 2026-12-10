'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Icon } from '../icon';
import { useCart, useUpdateCartLine } from '@/lib/hooks';
import { money } from '@/lib/format';
import { QtyStepper } from '../qty-stepper';
import { Portal } from '../portal';

// Slide-over cart. Lines are grouped by vendor, because each vendor ships its
// own part - the same idea the cart page and checkout follow.
export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { data: cart, isLoading } = useCart();
    const update = useUpdateCartLine();
    const panel = useRef<HTMLElement>(null);
    const returnFocus = useRef<Element | null>(null);

    useEffect(() => {
        if (!open) return;
        returnFocus.current = document.activeElement;
        panel.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            // keep Tab inside the drawer while it is open
            if (e.key === 'Tab' && panel.current) {
                const focusable = panel.current.querySelectorAll<HTMLElement>('a, button, input, select');
                const first = focusable[0], last = focusable[focusable.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
            (returnFocus.current as HTMLElement | null)?.focus?.();
        };
    }, [open, onClose]);

    const items = cart?.items ?? [];
    const groups = new Map<string, typeof items>();
    for (const item of items) {
        const list = groups.get(item.product.vendor.id) ?? [];
        list.push(item);
        groups.set(item.product.vendor.id, list);
    }
    const subtotal = items.reduce((n, i) => n + (i.variant?.price ?? i.product.price) * i.quantity, 0);

    return (
        <Portal>
            <div className={`overlay ${open ? 'is-open' : 'pointer-events-none'}`} onClick={onClose} aria-hidden="true" />
            <aside ref={panel} className={`drawer ${open ? 'is-open' : ''}`} aria-label="Your cart" aria-hidden={!open} inert={!open}>
                <div className="flex items-center justify-between px-5 h-16 border-b border-line">
                    <h2 className="text-lg font-semibold">Your cart <span className="text-ink-3 font-normal text-base">({items.length})</span></h2>
                    <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close cart" data-autofocus><Icon name="x" /></button>
                </div>
                <div className="flex-1 overflow-auto">
                    {isLoading && <div className="p-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-16" />)}</div>}
                    {!isLoading && items.length === 0 && (
                        <div className="p-10 text-center">
                            <span className="mx-auto w-14 h-14 rounded-full bg-sunk grid place-items-center text-ink-3"><Icon name="cart" className="w-6 h-6" /></span>
                            <p className="mt-4 font-semibold">Your cart is empty</p>
                            <p className="mt-1 text-sm text-ink-3">Mix products from any vendor. Each ships its own part.</p>
                            <Link href="/shop" onClick={onClose} className="btn btn-primary mt-5">Start shopping</Link>
                        </div>
                    )}
                    {[...groups.values()].map((lines) => (
                        <section key={lines[0].product.vendor.id} className="border-b border-line">
                            <h3 className="px-5 pt-4 pb-2 text-xs font-semibold text-ink-3 flex items-center gap-1.5">
                                <Icon name="store" className="w-3.5 h-3.5" />Shipped by {lines[0].product.vendor.name}
                            </h3>
                            <ul>
                                {lines.map((line) => (
                                    <li key={line.id} className="px-5 py-3 flex gap-3">
                                        <Link href={`/products/${line.productId}`} onClick={onClose} className="w-16 h-16 rounded-md bg-sunk overflow-hidden flex-none">
                                            {line.product.images[0]?.url && <img src={line.product.images[0].url} alt="" className="w-full h-full object-cover" />}
                                        </Link>
                                        <div className="flex-1 min-w-0">
                                            <Link href={`/products/${line.productId}`} onClick={onClose} className="text-sm font-medium leading-snug clamp-2 hover:underline">{line.product.name}</Link>
                                            {line.variant && <p className="text-2xs text-ink-3 mt-0.5">{line.variant.name}</p>}
                                            <div className="mt-2 flex items-center justify-between gap-2">
                                                <QtyStepper value={line.quantity} label={line.product.name} disabled={update.isPending}
                                                    onChange={(quantity) => update.mutate({ itemId: line.id, quantity })} />
                                                <span className="text-sm font-semibold tabular">{money((line.variant?.price ?? line.product.price) * line.quantity)}</span>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
                {items.length > 0 && (
                    <div className="border-t border-line p-5 space-y-3">
                        <div className="flex justify-between text-sm"><span className="text-ink-2">Subtotal</span><span className="font-semibold tabular">{money(subtotal)}</span></div>
                        <p className="text-2xs text-ink-3">Delivery is priced per vendor at checkout, for your address.</p>
                        <div className="grid grid-cols-2 gap-2">
                            <Link href="/cart" onClick={onClose} className="btn btn-secondary">View cart</Link>
                            <Link href="/checkout" onClick={onClose} className="btn btn-primary">Checkout</Link>
                        </div>
                    </div>
                )}
            </aside>
        </Portal>
    );
}
