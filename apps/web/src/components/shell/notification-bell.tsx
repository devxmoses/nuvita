'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { timeAgo } from '@/lib/format';
import type { Notification, Paginated } from '@/lib/types';
import { useToast } from '../providers';

// Unread badge + dropdown, kept live over Socket.IO. The socket connects
// straight to the API with a short-lived access token from /api/session/token;
// every other notification call goes through the /api forwarder.
export function NotificationBell({ socketUrl }: { socketUrl: string }) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    const unread = useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => apiClient<{ unread: number }>('/notifications/unread-count') });
    const list = useQuery({
        queryKey: ['notifications', 'list'],
        queryFn: () => apiClient<Paginated<Notification>>('/notifications?limit=8'),
        enabled: open,
    });

    useEffect(() => {
        let socket: Socket | null = null;
        let cancelled = false;
        (async () => {
            const response = await fetch('/api/session/token');
            if (!response.ok || cancelled) return;
            const { token } = (await response.json()) as { token: string };
            socket = io(`${socketUrl}/notifications`, { auth: { token }, transports: ['websocket'] });
            socket.on('notification', (n: Notification) => {
                queryClient.invalidateQueries({ queryKey: ['notifications'] });
                toast(n.title, n.data?.orderId ? { action: { label: 'View', href: `/account/orders/${n.data.orderId}` } } : {});
            });
            // the token expires; reconnect with a fresh one instead of failing silently
            socket.on('unauthorized', async () => {
                socket?.disconnect();
                const again = await fetch('/api/session/token');
                if (again.ok && socket) {
                    socket.auth = { token: ((await again.json()) as { token: string }).token };
                    socket.connect();
                }
            });
        })();
        return () => { cancelled = true; socket?.disconnect(); };
    }, [socketUrl, queryClient, toast]);

    useEffect(() => {
        const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('click', onClick);
        return () => document.removeEventListener('click', onClick);
    }, []);

    const markAll = async () => {
        await apiClient('/notifications/read-all', { method: 'PATCH' });
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };

    const count = unread.data?.unread ?? 0;
    return (
        <div ref={ref} className="relative">
            <button type="button" className="btn btn-ghost btn-icon relative" aria-label={`Notifications${count ? `, ${count} unread` : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
                <Icon name="bell" />
                {count > 0 && <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[10px] font-bold grid place-items-center tabular">{count > 9 ? '9+' : count}</span>}
            </button>
            {open && (
                <div className="popover right-0 top-[calc(100%+6px)] w-[360px] max-w-[calc(100vw-24px)]">
                    <div className="panel-head">
                        <h2 className="panel-title">Notifications</h2>
                        {count > 0 && <button type="button" onClick={markAll} className="text-xs font-medium text-brand hover:underline">Mark all read</button>}
                    </div>
                    <ul className="max-h-[420px] overflow-auto divide-line">
                        {list.isLoading && <li className="p-4"><div className="skel h-10" /></li>}
                        {list.data?.data.length === 0 && <li className="p-6 text-center text-sm text-ink-3">Nothing yet. Order updates appear here.</li>}
                        {list.data?.data.map((n) => (
                            <li key={n.id}>
                                <Link href={n.data?.orderId ? `/account/orders/${n.data.orderId}` : '/account/notifications'} onClick={() => setOpen(false)}
                                    className={`flex gap-3 px-4 py-3 hover:bg-sunk ${n.readAt ? '' : 'bg-brand-50/60'}`}>
                                    <span className={`mt-1.5 w-2 h-2 rounded-full flex-none ${n.readAt ? 'bg-transparent' : 'bg-brand'}`} />
                                    <span className="flex-1 min-w-0">
                                        <span className="block text-sm font-medium">{n.title}</span>
                                        <span className="block text-xs text-ink-3 mt-0.5 clamp-2">{n.body}</span>
                                        <span className="block text-2xs text-ink-3 mt-1">{timeAgo(n.createdAt)}</span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Link href="/account/notifications" onClick={() => setOpen(false)} className="block text-center text-sm font-medium text-brand py-3 border-t border-line hover:underline">See all</Link>
                </div>
            )}
        </div>
    );
}
