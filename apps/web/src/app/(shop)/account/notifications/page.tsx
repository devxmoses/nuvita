import type { Metadata } from 'next';
import { NotificationList } from '@/components/account/notifications';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsPage() {
    return (
        <div>
            <h1 className="font-display text-4xl">Notifications</h1>
            <p className="mt-2 text-ink-3">Order and shipment updates. New ones also arrive live, while the site is open.</p>
            <NotificationList />
        </div>
    );
}
