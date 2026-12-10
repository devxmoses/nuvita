import type { Metadata } from 'next';
import { PageHead } from '@/components/dash/shell';
import { CatalogueEditor } from '@/components/admin/catalogue-editor';
import { api } from '@/lib/api';
import type { Market } from '@/lib/types';

export const metadata: Metadata = { title: 'Markets & categories' };

export default async function CataloguePage() {
    // uncached read: an admin must see their own edits straight away
    const markets = await api<Market[]>('/markets');
    return (
        <>
            <PageHead title="Markets & categories" sub="Markets are the top navigation; categories sit under them, each with its own shopper filters. Changes appear in the store within a few minutes." />
            <CatalogueEditor markets={markets} />
        </>
    );
}
