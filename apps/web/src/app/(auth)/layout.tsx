import Link from 'next/link';
import { LogoMark } from '@/components/shell/logo';

// Sign-in pages get a calm two-panel layout instead of the full store header
export default function AuthLayout({ children }: LayoutProps<'/'>) {
    return (
        <div className="min-h-screen grid lg:grid-cols-2">
            <div className="flex flex-col px-6 py-8 sm:px-12">
                <Link href="/" className="flex items-center gap-2"><LogoMark /><span className="font-display text-[22px] font-semibold">Nuvita</span></Link>
                <main id="main" className="flex-1 grid place-items-center py-10"><div className="w-full max-w-sm">{children}</div></main>
            </div>
            <div className="hidden lg:block relative overflow-hidden bg-brand-700">
                <img src="https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=1400&q=70&auto=format&fit=crop" alt="" className="absolute inset-0 w-full h-full object-cover opacity-60" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f17] via-[#0b1f17]/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-12 text-white">
                    <p className="font-display text-4xl leading-tight max-w-md">One marketplace for the household, its animals and the farm that feeds it.</p>
                    <p className="mt-4 text-white/75 max-w-md">Mix verified vendors in one cart. Each ships its own part, tracked to your door.</p>
                </div>
            </div>
        </div>
    );
}
