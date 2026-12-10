import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus } from '../../generated/prisma/enums'
import { DailyRow, dailySeries, sinceDays } from '../common/utils/daily-series';

const COLLECTED_STATUS: OrderStatus[] = [
    OrderStatus.PAID,
    OrderStatus.SHIPPED,
    OrderStatus.DELIVERED,
];

@Injectable()
export class AdminService {
    constructor (private readonly prisma: PrismaService) {}

    async getStats(){
        return this.prisma.$transaction(async(tx)=>{
            const users = await tx.user.count();
            const vendors = await tx.vendor.count();
            const products = await tx.product.count();
            const orders = await tx.order.count();
            const reviews = await tx.review.count();

            const ordersByStatus = await tx.order.groupBy({
                by:['status'],
                _count:{_all:true},
                orderBy: {status:'asc'},
            });

            const revenue = await tx.order.aggregate({
                where:{ status: {in: COLLECTED_STATUS}},
                _sum: { total:true},
            });

            const topVendors = await tx.orderItem.groupBy({
                by: ['vendorId'],
                _sum: { quantity:true},
                _count:{_all:true},
                orderBy: {_sum:{quantity:'desc'}},
                take: 5,
            });
            
            return {
                totals: {users, vendors, products, orders, reviews},
                ordersByStatus: Object.fromEntries(
                    ordersByStatus.map((row)=>[row.status, row._count._all]),
                ), //.map produces [['DELIVERED', 3], ['PENDING', 5]], Object.fromEntries produces { DELIVERED: 3, PENDING: 5 }
                revenue:{
                    collected: revenue._sum.total ?? 0,
                    currency:'usd',
                    note:'Minor units. Counts PAID, SHIPPED AND DELIVERED orders only.',
                },
                topVendors: topVendors.map((row)=>({
                    vendorId: row.vendorId,
                    unitsSold: row._sum.quantity ?? 0,
                    lineItems: row._count._all,
                })),
            }
        });
    }

    // The admin home: 30 days of collected revenue, the queues that need a person,
    // and the newest orders. Separate from getStats so that contract stays stable.
    async overview(days = 30){
        const since = sinceDays(days);
        const collected = COLLECTED_STATUS.map((status) => `${status}`);

        const [daily, pendingVendors, pendingSpecies, recentOrders, totals, newUsers] = await Promise.all([
            this.prisma.$queryRaw<DailyRow[]>`
                SELECT date_trunc('day', "createdAt") AS day, SUM("total") AS amount, COUNT(*) AS count
                FROM "Order"
                WHERE "status"::text = ANY(${collected}) AND "createdAt" >= ${since}
                GROUP BY 1 ORDER BY 1
            `,
            this.prisma.vendor.count({ where: { isApproved: false } }),
            this.prisma.species.count({ where: { isApproved: false } }),
            this.prisma.order.findMany({
                orderBy: { createdAt: 'desc' },
                take: 8,
                include: { buyer: { select: { id: true, name: true } }, _count: { select: { vendorOrders: true } } },
            }),
            this.prisma.order.aggregate({
                where: { status: { in: COLLECTED_STATUS }, createdAt: { gte: since } },
                _sum: { total: true }, _count: { _all: true },
            }),
            this.prisma.user.count({ where: { createdAt: { gte: since } } }),
        ]);

        const revenue = totals._sum.total ?? 0;
        return {
            windowDays: days,
            revenue,
            orders: totals._count._all,
            averageOrderValue: totals._count._all ? Math.round(revenue / totals._count._all) : 0,
            newUsers,
            series: dailySeries(daily, days),
            queues: { pendingVendors, pendingSpecies },
            recentOrders,
        };
    }

    async orders(status?: OrderStatus, page = 1, limit = 25){
        const where = status ? { status } : {};
        const [data, total] = await this.prisma.$transaction([
            this.prisma.order.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    buyer: { select: { id: true, name: true, email: true } },
                    vendorOrders: { select: { id: true, status: true, subtotal: true, vendor: { select: { id: true, name: true } } } },
                },
            }),
            this.prisma.order.count({ where }),
        ]);
        return { data, meta: { total, page, limit, pageCount: Math.ceil(total / limit) } };
    }
}
