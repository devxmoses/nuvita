'use client';

import { useEffect } from 'react';
import { Icon } from '@/components/icon';

// Shown when a storefront page fails to render - usually the API being
// unreachable. The header and footer stay; only the page body is replaced.
export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => { console.error(error); }, [error]);
    return (
        <div className="max-w-xl mx-auto px-6 py-24 text-center">
            <span className="mx-auto w-14 h-14 rounded-full bg-danger-50 grid place-items-center text-danger"><Icon name="alert" className="w-6 h-6" /></span>
            <h1 className="mt-4 text-xl font-semibold">Something went wrong loading this page</h1>
            <p className="mt-2 text-ink-3">The marketplace may be briefly unavailable. Your cart and orders are safe.</p>
            {error.digest && <p className="mt-2 font-mono text-xs text-ink-3">Reference {error.digest}</p>}
            <button type="button" onClick={reset} className="btn btn-primary mt-6">Try again</button>
        </div>
    );
}
