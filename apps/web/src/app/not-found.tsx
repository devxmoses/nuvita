import Link from 'next/link';
import { LogoMark } from '@/components/shell/logo';

export default function NotFound() {
    return (
        <main id="main" className="min-h-screen grid place-items-center px-6 text-center">
            <div>
                <LogoMark size={40} />
                <p className="mt-6 font-display text-6xl text-brand">404</p>
                <h1 className="mt-2 text-xl font-semibold">We could not find that page</h1>
                <p className="mt-2 text-ink-3 max-w-sm mx-auto">The product may have sold out for good, or the link is from an older version of the store.</p>
                <div className="mt-6 flex justify-center gap-2">
                    <Link href="/" className="btn btn-primary">Back to the store</Link>
                    <Link href="/shop" className="btn btn-secondary">Browse products</Link>
                </div>
            </div>
        </main>
    );
}
