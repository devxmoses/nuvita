'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { formatDateTime } from '@/lib/format';
import type { Notification, Paginated } from '@/lib/types';

export function NotificationList() {
    const queryClient = useQueryClient();
    const { data, isLoading } = useQuery({ queryKey: ['notifications', 'page'], queryFn: () => apiClient<Paginated<Notification>>('/notifications?limit=50') });
    const read = async (id: string) => {
        await apiClient(`/notifications/${id}/read`, { method: 'PATCH' });
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    return (
        <div className="mt-6">
            <div className="flex justify-end">
                <button type="button" className="btn btn-secondary btn-sm" onClick={async () => { await apiClient('/notifications/read-all', { method: 'PATCH' }); queryClient.invalidateQueries({ queryKey: ['notifications'] }); }}>Mark all read</button>
            </div>
            <ul className="mt-3 panel divide-line">
                {isLoading && <li className="p-5"><div className="skel h-10" /></li>}
                {data?.data.length === 0 && <li className="p-10 text-center text-ink-3 text-sm">No notifications yet.</li>}
                {data?.data.map((n) => (
                    <li key={n.id} className={`p-4 flex gap-3 ${n.readAt ? '' : 'bg-brand-50/50'}`}>
                        <Icon name="bell" className={`w-5 h-5 flex-none ${n.readAt ? 'text-ink-3' : 'text-brand'}`} />
                        <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{n.title}</p>
                            <p className="text-sm text-ink-2 mt-0.5">{n.body}</p>
                            <p className="text-xs text-ink-3 mt-1">{formatDateTime(n.createdAt)}</p>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                            {n.data?.orderId && <Link href={`/account/orders/${n.data.orderId}`} className="text-sm text-brand hover:underline">View order</Link>}
                            {!n.readAt && <button type="button" onClick={() => read(n.id)} className="text-xs text-ink-3 hover:text-ink underline">Mark read</button>}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
