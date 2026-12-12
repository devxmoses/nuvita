'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icon';

// ------------------------------------------------------------------ session
// The server reads the session from the cookie and passes the bits the client
// needs here, so client components never fetch "who am I" on their own.
export interface ClientSession {
    userId: string;
    email: string;
    name?: string;
    isAdmin: boolean;
    isVendor: boolean;
    isSupport?: boolean;
}
const SessionContext = createContext<ClientSession | null>(null);
export const useSession = () => useContext(SessionContext);

// ------------------------------------------------------------------ toasts
type Toast = { id: number; message: string; tone?: 'error'; action?: { label: string; href: string } };
const ToastContext = createContext<(message: string, options?: Omit<Toast, 'id' | 'message'>) => void>(() => {});
export const useToast = () => useContext(ToastContext);

function ToastRegion({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
    return (
        <div className="toast-region" role="status" aria-live="polite">
            {toasts.map((toast) => (
                <div key={toast.id} className="toast">
                    <Icon name={toast.tone === 'error' ? 'alert' : 'check'} className={`w-4 h-4 flex-none ${toast.tone === 'error' ? 'text-[#ffb4a8]' : 'text-[#9fd9b7]'}`} />
                    <span className="flex-1">{toast.message}</span>
                    {toast.action && <a href={toast.action.href} className="text-sm">{toast.action.label}</a>}
                    <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
                        <Icon name="x" className="w-4 h-4" />
                    </button>
                </div>
            ))}
        </div>
    );
}

export function Providers({ session, children }: { session: ClientSession | null; children: ReactNode }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false, retry: 1 } },
    }));
    const [toasts, setToasts] = useState<Toast[]>([]);
    const nextId = useRef(1);

    const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
    const toast = useCallback((message: string, options: Omit<Toast, 'id' | 'message'> = {}) => {
        const id = nextId.current++;
        setToasts((all) => [...all.slice(-2), { id, message, ...options }]);
        setTimeout(() => dismiss(id), 4200);
    }, [dismiss]);
    const toastValue = useMemo(() => toast, [toast]);

    return (
        <SessionContext value={session}>
            <QueryClientProvider client={queryClient}>
                <ToastContext value={toastValue}>
                    {children}
                    <ToastRegion toasts={toasts} dismiss={dismiss} />
                </ToastContext>
            </QueryClientProvider>
        </SessionContext>
    );
}
