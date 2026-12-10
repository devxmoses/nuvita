// The money split for one delivered vendor order, in minor units.
//
// Commission is taken on the items only. The delivery fee is the vendor's cost of
// shipping, so it passes through to them in full. Rounding is to the nearest
// cent, half up, applied once to the commission; the payout is what is left, so
// commission + payout always add back up to exactly what the buyer paid for
// this vendor's part.
export interface Settlement {
    rate: number;
    commission: number;
    payout: number;
}

export const DEFAULT_COMMISSION_RATE = 0.12;

export function commissionRate(vendorRate: number | null | undefined, configured?: string): number {
    if (vendorRate !== null && vendorRate !== undefined) return vendorRate;
    const parsed = configured !== undefined ? Number(configured) : NaN;
    return Number.isFinite(parsed) && parsed >= 0 && parsed < 1 ? parsed : DEFAULT_COMMISSION_RATE;
}

export function settle(subtotal: number, deliveryFee: number, rate: number): Settlement {
    const commission = Math.round(subtotal * rate);
    return { rate, commission, payout: subtotal - commission + deliveryFee };
}
