import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { Icon } from '@/components/icon';
import { api } from '@/lib/api';
import { getActiveVendor } from '@/lib/vendor';
import { money } from '@/lib/format';
import type { ProductCard } from '@/lib/types';

export const metadata: Metadata = { title: 'Products' };

export default async function VendorProductsPage() {
    const vendor = (await getActiveVendor())!;
    const products = await api<ProductCard[]>(`/vendors/${vendor.id}/products`);
    return (
        <>
            <PageHead title="Products" sub={`${products.length} products · inactive ones are hidden from shoppers`}
                actions={<Link href="/vendor/products/new" className="btn btn-primary btn-sm"><Icon name="plus" className="w-4 h-4" />Add product</Link>} />
            <div className="panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Product</th><th>Category</th><th className="num">Price</th><th className="num">Stock</th><th className="num">Sold</th><th>Status</th><th /></tr></thead>
                    <tbody>
                        {products.map((p) => {
                            const stock = p.variants.length ? p.variants.reduce((n, v) => n + v.stock, 0) : p.stock;
                            const image = p.images[0]?.url;
                            return (
                                <tr key={p.id}>
                                    <td>
                                        <Link href={`/vendor/products/${p.id}`} className="flex items-center gap-3 hover:underline">
                                            <span className="w-10 h-10 rounded-md bg-sunk overflow-hidden flex-none">{image && <img src={image} alt="" className="w-full h-full object-cover" />}</span>
                                            <span className="font-medium max-w-[280px] truncate">{p.name}</span>
                                        </Link>
                                    </td>
                                    <td className="text-ink-2">{p.category?.name ?? '—'}</td>
                                    <td className="num">{p.variants.length > 1 ? <span className="text-ink-3 text-xs mr-1">from</span> : null}{money(p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : p.price)}</td>
                                    <td className="num"><span className={stock === 0 ? 'text-danger font-semibold' : stock <= 5 ? 'text-warning font-semibold' : ''}>{stock}</span></td>
                                    <td className="num">{p.soldCount}</td>
                                    <td>{p.isActive ? <span className="status status-success">Active</span> : <span className="status status-neutral">Hidden</span>}</td>
                                    <td className="text-right"><Link href={`/vendor/products/${p.id}`} className="btn btn-ghost btn-sm"><Icon name="edit" className="w-4 h-4" />Edit</Link></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {products.length === 0 && <p className="p-10 text-center text-sm text-ink-3">No products yet. Add your first one.</p>}
            </div>
        </>
    );
}
