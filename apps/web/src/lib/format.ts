const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const compactNumber = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

// Prices travel as integer minor units (cents) end to end; only the screen sees dollars.
export const money = (cents: number) => currency.format(cents / 100);
export const compact = (n: number) => compactNumber.format(n);

export const discountPct = (price: number, compareAt?: number | null) =>
    compareAt && compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;

export function formatDate(value: string | Date, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
    return new Date(value).toLocaleDateString('en-US', options);
}

export function formatDateTime(value: string | Date) {
    return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function timeAgo(value: string | Date) {
    const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days} d ago`;
    return formatDate(value);
}

// A short, readable reference for an order id (cuid) - the full id stays in URLs
export const orderRef = (id: string) => `NV-${id.slice(-6).toUpperCase()}`;

export function titleCase(value: string) {
    return value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');
}
