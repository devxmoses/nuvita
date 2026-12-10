import type { Metadata, Viewport } from 'next';
import { Fraunces, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import { Providers } from '@/components/providers';
import { getSession } from '@/lib/session';
import { getCurrentUser } from '@/lib/data';
import './globals.css';

// The prototype's type system: Fraunces for display, Instrument Sans for the
// interface, JetBrains Mono for order references and SKUs. next/font self-hosts
// them, so there is no request to Google at runtime.
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', axes: ['opsz'] });
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', weight: ['400', '500'] });

export const metadata: Metadata = {
    title: { default: 'Nuvita | Food, pet, farm & health supplies from verified vendors', template: '%s | Nuvita' },
    description: 'Shop groceries, supplements, pet food, livestock feed, veterinary products and equipment from verified independent vendors. One cart, one checkout, tracked delivery.',
    openGraph: { title: 'Nuvita Marketplace', description: 'One marketplace for the household, its animals and the farm that feeds it.' },
};

export const viewport: Viewport = { themeColor: '#1f4d3a' };

export default async function RootLayout({ children }: LayoutProps<'/'>) {
    const session = await getSession();
    const user = session ? await getCurrentUser() : null;
    return (
        <html lang="en" className={`${fraunces.variable} ${instrument.variable} ${jetbrains.variable}`}>
            <body className="min-h-screen bg-paper text-ink">
                <Providers session={session && user ? { ...session, name: user.name } : null}>{children}</Providers>
            </body>
        </html>
    );
}
