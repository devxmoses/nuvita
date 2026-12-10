import type { Metadata } from 'next';
import { ProfileForm } from '@/components/account/profile-form';
import { getCurrentUser } from '@/lib/data';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfilePage() {
    const user = (await getCurrentUser())!;
    return (
        <div>
            <h1 className="font-display text-4xl">Profile</h1>
            <p className="mt-2 text-ink-3">Member since {formatDate(user.createdAt, { month: 'long', year: 'numeric' })}{user.isVendor && ' · Vendor'}{user.isAdmin && ' · Admin'}</p>
            <ProfileForm user={user} />
        </div>
    );
}
