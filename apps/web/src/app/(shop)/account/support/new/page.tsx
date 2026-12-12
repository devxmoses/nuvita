import type { Metadata } from 'next';
import Link from 'next/link';
import { NewTicketForm } from '@/components/support/new-ticket-form';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';

export const metadata: Metadata = { title: 'Contact support' };

export default async function NewTicketPage({ searchParams }: PageProps<'/account/support/new'>) {
    const [{ order, category, ref }, orders] = await Promise.all([searchParams, api<Order[]>('/orders')]);
    const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
    return (
        <div>
            <Link href="/account/support" className="text-sm text-brand hover:underline">Back to your requests</Link>
            <h1 className="mt-3 font-display text-4xl">Contact support</h1>
            <p className="mt-2 text-ink-3">A real person reads every request. The more detail you give, the fewer questions we need to ask.</p>
            <NewTicketForm orders={orders.slice(0, 20)} initial={{ orderId: one(order), category: one(category), ref: one(ref) }} />
        </div>
    );
}
