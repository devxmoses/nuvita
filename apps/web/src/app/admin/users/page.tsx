import type { Metadata } from 'next';
import { PageHead } from '@/components/dash/shell';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { User } from '@/lib/types';

export const metadata: Metadata = { title: 'Users' };

export default async function UsersPage() {
    const users = await api<User[]>('/users');
    return (
        <>
            <PageHead title="Users" sub={`${users.length} accounts`} />
            <div className="panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Joined</th></tr></thead>
                    <tbody>{users.map((u) => (
                        <tr key={u.id}>
                            <td className="font-medium">{u.name}</td>
                            <td>{u.email}</td>
                            <td className="space-x-1">{u.isAdmin && <span className="badge badge-info">Admin</span>}{u.isVendor && <span className="badge badge-brand">Vendor</span>}{!u.isAdmin && !u.isVendor && <span className="badge badge-neutral">Customer</span>}</td>
                            <td>{formatDate(u.createdAt)}</td>
                        </tr>
                    ))}</tbody>
                </table>
            </div>
        </>
    );
}
