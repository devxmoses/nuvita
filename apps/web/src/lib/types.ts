// Shapes of the API responses the web app reads. Hand-written to match the Nest
// services; see the tutorial for generating them from the OpenAPI spec instead.

export interface Paginated<T> {
    data: T[];
    meta: { total: number; page: number; limit: number; pageCount: number };
}

export interface CategoryFilter {
    key: string;
    label: string;
    options: string[];
}

export interface NavCategory {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    position: number;
    featured: boolean;
    filters: CategoryFilter[];
    children: { id: string; name: string; slug: string }[];
}

export interface Market {
    id: string;
    slug: string;
    name: string;
    shortName: string | null;
    blurb: string | null;
    imageUrl: string | null;
    icon: string | null;
    categories: NavCategory[];
}

export interface CategoryPage {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    filters: CategoryFilter[];
    market: { id: string; slug: string; name: string } | null;
    parent: { id: string; name: string; slug: string } | null;
    children: { id: string; name: string; slug: string }[];
    siblings: { id: string; name: string; slug: string }[];
}

export interface ProductImage {
    id: string;
    key: string;
    url: string | null;
    alt: string | null;
    position: number;
}

export interface Variant {
    id: string;
    name: string;
    price: number;
    stock: number;
    sku?: string | null;
    isActive?: boolean;
}

export type ProductKind =
    | 'GENERAL' | 'FOOD' | 'BEVERAGE' | 'SUPPLEMENT' | 'WELLNESS' | 'PETFOOD' | 'PET'
    | 'FEED' | 'VET' | 'AGRI' | 'EQUIPMENT' | 'LIVE';

export interface ProductCard {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    brand: string | null;
    price: number;
    compareAtPrice: number | null;
    unit: string | null;
    kind: ProductKind;
    badges: string[];
    attributes: Record<string, string[]>;
    requiresPrescription: boolean;
    coldChain: boolean;
    ratingAvg: number;
    ratingCount: number;
    soldCount: number;
    stock: number;
    isActive: boolean;
    vendorId: string;
    categoryId: string | null;
    vendor: { id: string; name: string; slug: string; city: string | null };
    category: { id: string; name: string; slug: string } | null;
    images: ProductImage[];
    variants: Variant[];
}

export type Rows = [string, string][];

// Kind-specific product page sections (see the API's seed and ProductKind)
export interface ProductDetails {
    specs?: Record<string, string>;
    nutrition?: { per: string; rows: Rows };
    usage?: string;
    ingredients?: string;
    allergens?: string;
    warnings?: string;
    composition?: string;
    analysis?: Rows;
    feeding?: Rows;
    dosage?: Rows;
    withdrawal?: Rows;
    inBox?: string[];
    application?: Rows;
    stocking?: Rows;
    bulk?: { min: number; off: number }[];
    freight?: boolean;
    live?: boolean;
    restock?: string;
}

export interface ProductPage extends Omit<ProductCard, 'vendor' | 'category'> {
    details: ProductDetails | null;
    segments: string[];
    vendor: {
        id: string; name: string; slug: string; city: string | null; tagline: string | null;
        isApproved: boolean; brandColor: string | null; coverImageUrl: string | null; createdAt: string;
    };
    category: {
        id: string; name: string; slug: string;
        market: { id: string; slug: string; name: string } | null;
        parent: { id: string; name: string; slug: string; market: { id: string; slug: string; name: string } | null } | null;
    } | null;
    species: { id: string; name: string; slug: string }[];
}

export interface Facets {
    total: number;
    brands: { value: string; count: number }[];
    attributes: Record<string, { value: string; count: number }[]>;
    price: { min: number; max: number } | null;
}

export interface Review {
    id: string;
    rating: number;
    comment: string | null;
    productId: string;
    authorId: string;
    authorName: string;
    createdAt: string;
}

export interface Vendor {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    tagline: string | null;
    city: string | null;
    coverImageUrl: string | null;
    brandColor: string | null;
    isApproved: boolean;
    approvedAt: string | null;
    logoKey: string | null;
    logoUrl?: string | null;
    createdAt: string;
    _count?: { products?: number; vendorOrders?: number };
}

export interface Storefront extends Vendor {
    stats: { productCount: number; ratingAvg: number; ratingCount: number; unitsSold: number };
    deliveryZones: { id: string; name: string; city: string | null; state: string | null; country: string; fee: number; freeAbove: number | null }[];
}

export interface Address {
    id: string;
    label: string | null;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string | null;
    country: string;
    phone: string | null;
    isDefault: boolean;
}

export interface CartLine {
    id: string;
    quantity: number;
    productId: string;
    variantId: string | null;
    product: ProductCard & { images: ProductImage[] };
    variant: Variant | null;
}

export interface Cart {
    id?: string;
    userId: string;
    items: CartLine[];
}

export interface Quote {
    address: Address | null;
    groups: {
        vendor: { id: string; name: string; slug: string; city: string | null };
        items: CartLine[];
        subtotal: number;
        delivery: { zoneId: string; zoneName: string; fee: number } | null;
        deliverable: boolean | null;
        problems: { itemId: string; reason: 'unavailable' | 'stock'; available?: number }[];
    }[];
    itemCount: number;
    itemsTotal: number;
    deliveryTotal: number;
    total: number;
    canCheckout: boolean;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type VendorOrderStatus = 'PENDING' | 'ACCEPTED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface OrderItem {
    id: string;
    productId: string;
    variantId: string | null;
    vendorId: string;
    vendorOrderId: string | null;
    productName: string;
    variantName: string | null;
    quantity: number;
    unitPrice: number;
}

export interface VendorOrder {
    id: string;
    orderId: string;
    vendorId: string;
    status: VendorOrderStatus;
    subtotal: number;
    deliveryFee: number;
    commissionAmount?: number | null;
    payoutAmount?: number | null;
    payoutStatus?: string | null;
    createdAt: string;
    updatedAt: string;
    items: OrderItem[];
    vendor?: { id: string; name: string; slug?: string };
    order?: { id: string; status: OrderStatus; createdAt: string; shippingSnapshot: ShippingSnapshot | null };
}

export interface ShippingSnapshot {
    label: string | null;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string | null;
    country: string;
    phone: string | null;
}

export interface Order {
    id: string;
    buyerId: string;
    status: OrderStatus;
    itemsTotal: number;
    deliveryTotal: number;
    total: number;
    shippingSnapshot: ShippingSnapshot | null;
    createdAt: string;
    items: OrderItem[];
    vendorOrders: VendorOrder[];
}

export interface Notification {
    id: string;
    type: string;
    title: string;
    body: string;
    data: Record<string, string> | null;
    readAt: string | null;
    createdAt: string;
}

export interface User {
    id: string;
    email: string;
    name: string;
    isAdmin: boolean;
    isVendor: boolean;
    isSupport?: boolean;
    createdAt: string;
}

export interface DailyPoint {
    date: string;
    amount: number;
    count: number;
}

export interface VendorStats {
    windowDays: number;
    revenue: number;
    orders: number;
    averageOrderValue: number;
    ratingAvg: number;
    ratingCount: number;
    series: DailyPoint[];
    ordersByStatus: Partial<Record<VendorOrderStatus, number>>;
    topProducts: { id: string; name: string; soldCount: number; price: number; ratingAvg: number; stock: number }[];
    lowStock: { productId: string; variantId?: string; name: string; stock: number }[];
}

export interface Species {
    id: string;
    name: string;
    slug: string;
    segment: string;
    isApproved: boolean;
}

export interface DeliveryZone {
    id: string;
    vendorId: string;
    name: string;
    country: string;
    state: string | null;
    city: string | null;
    fee: number;
    freeAbove: number | null;
    isActive: boolean;
}

// ---------------------------------------------------------------- support
export type TicketStatus = 'NEW' | 'OPEN' | 'WAITING_ON_CUSTOMER' | 'ESCALATED' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'P1' | 'P2' | 'P3' | 'P4';
export type TicketCategory = 'ORDER' | 'DELIVERY' | 'PAYMENT' | 'REFUND' | 'ACCOUNT' | 'VENDOR' | 'TECHNICAL' | 'OTHER';
export type TicketImpact = 'BLOCKED' | 'DEGRADED' | 'QUESTION';
export type EscalationTeam = 'ENGINEERING' | 'PAYMENTS' | 'VENDOR_OPERATIONS' | 'TRUST_AND_SAFETY';

export interface TicketMessage {
    id: string;
    body: string;
    internal: boolean;
    createdAt: string;
    authorId: string;
    author: { id: string; name: string; isSupport: boolean; isAdmin: boolean };
}

export interface Ticket {
    id: string;
    number: number;
    ref: string;
    subject: string;
    category: TicketCategory;
    impact: TicketImpact;
    priority: TicketPriority;
    status: TicketStatus;
    requesterId: string;
    requester: { id: string; name: string; email: string };
    assignee: { id: string; name: string } | null;
    orderId: string | null;
    orderRef: string | null;
    order: { id: string; status: OrderStatus; total: number } | null;
    escalatedTo: EscalationTeam | null;
    requestId: string | null;
    firstResponseDueAt: string;
    firstRespondedAt: string | null;
    resolvedAt: string | null;
    createdAt: string;
    updatedAt: string;
    sla: { state: 'met' | 'on_track' | 'at_risk' | 'breached'; minutesLeft: number | null };
    _count?: { messages: number };
    messages?: TicketMessage[];
}
