import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Create account' };

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
    const { next } = await searchParams;
    const target = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : undefined;
    if (await getSession()) redirect(target ?? '/');
    return <AuthForm mode="register" next={target} showDemo={false} />;
}
