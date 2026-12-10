import { AccountNav } from '@/components/account/account-nav';
import { requireSession } from '@/lib/session';
import { getCurrentUser } from '@/lib/data';

export default async function AccountLayout({ children }: LayoutProps<'/account'>) {
    await requireSession('/account');
    const user = await getCurrentUser();
    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pt-8 grid lg:grid-cols-[240px_minmax(0,1fr)] gap-8">
            <aside>
                <p className="text-sm text-ink-3">Signed in as</p>
                <p className="font-semibold truncate">{user?.name}</p>
                <AccountNav />
            </aside>
            <div className="min-w-0">{children}</div>
        </div>
    );
}
