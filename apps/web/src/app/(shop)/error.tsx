'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Icon } from '@/components/icon';

// Shown when a storefront page fails to render - usually the API being
// unreachable. The header and footer stay; only the page body is replaced.
// The reference lets support find this exact failure in the server logs.
export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => { console.error(error); }, [error]);
    const reference = error.digest;
    return (
        <div className="max-w-xl mx-auto px-6 py-24 text-center">
            <span className="mx-auto w-14 h-14 rounded-full bg-danger-50 grid place-items-center text-danger"><Icon name="alert" className="w-6 h-6" /></span>
            <h1 className="mt-4 text-xl font-semibold">Something went wrong loading this page</h1>
            <p className="mt-2 text-ink-3">The marketplace may be briefly unavailable. Your cart and orders are safe.</p>
            {reference && (
                <p className="mt-4 text-sm">Support reference <span className="font-mono bg-sunk rounded px-2 py-1 select-all">{reference}</span></p>
            )}
            <div className="mt-6 flex justify-center gap-2">
                <button type="button" onClick={reset} className="btn btn-primary">Try again</button>
                <Link href={`/account/support/new?category=TECHNICAL${reference ? `&ref=${encodeURIComponent(reference)}` : ''}`} className="btn btn-secondary">Report this problem</Link>
            </div>
        </div>
    );
}
