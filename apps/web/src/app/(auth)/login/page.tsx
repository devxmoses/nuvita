import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
    const { next } = await searchParams;
    const target = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : undefined;
    if (await getSession()) redirect(target ?? '/');
    return <AuthForm mode="login" next={target} showDemo={process.env.SHOW_DEMO_ACCOUNTS !== 'false'} />;
}
