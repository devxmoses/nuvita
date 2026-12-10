import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { api } from './api';
import type { Vendor } from './types';

export const VENDOR_COOKIE = 'nv_vendor';

export const getMyVendors = cache(() => api<(Vendor & { _count: { products: number; vendorOrders: number } })[]>('/vendors/mine'));

// A user may run several storefronts; the portal works on one at a time, chosen
// with the switcher and remembered in a cookie. Falls back to the first.
export const getActiveVendor = cache(async () => {
    const vendors = await getMyVendors();
    const chosen = (await cookies()).get(VENDOR_COOKIE)?.value;
    return vendors.find((v) => v.id === chosen) ?? vendors[0] ?? null;
});
