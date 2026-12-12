import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Prisma } from '../../generated/prisma/client';
import { TicketPriority, TicketStatus } from '../../generated/prisma/enums';
import { CreateTicketDto, TicketMessageDto, UpdateTicketDto } from './dto/support.dto';
import { derivePriority, firstResponseDue, slaState, ticketRef } from './sla';

export interface Actor {
    id: string;
    isAdmin?: boolean;
    isSupport?: boolean;
}

const isAgent = (actor: Actor) => actor.isSupport === true || actor.isAdmin === true;

const LIST_INCLUDE = {
    requester: { select: { id: true, name: true, email: true } },
    assignee: { select: { id: true, name: true } },
    order: { select: { id: true, status: true, total: true } },
    _count: { select: { messages: true } },
} satisfies Prisma.SupportTicketInclude;

// Same reference the web app shows customers: the last 6 characters of the id
export const orderRef = (id: string) => `NV-${id.slice(-6).toUpperCase()}`;

@Injectable()
export class SupportService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) {}

    private present<T extends { number: number; priority: TicketPriority; firstResponseDueAt: Date; firstRespondedAt: Date | null; createdAt: Date; orderId?: string | null }>(ticket: T) {
        return {
            ...ticket,
            ref: ticketRef(ticket.number),
            orderRef: ticket.orderId ? orderRef(ticket.orderId) : null,
            sla: slaState(ticket),
        };
    }

    // ------------------------------------------------------------ customers

    async create(requesterId: string, dto: CreateTicketDto) {
        if (dto.orderId) {
            // only the requester's own order can be attached
            const order = await this.prisma.order.findFirst({ where: { id: dto.orderId, buyerId: requesterId }, select: { id: true } });
            if (!order) throw new NotFoundException(`Order with ID ${dto.orderId} not found`);
        }
        const priority = derivePriority(dto.category, dto.impact);
        const ticket = await this.prisma.supportTicket.create({
            data: {
                subject: dto.subject,
                category: dto.category,
                impact: dto.impact,
                priority,
                requesterId,
                orderId: dto.orderId,
                requestId: dto.requestId,
                firstResponseDueAt: firstResponseDue(priority),
                messages: { create: { authorId: requesterId, body: dto.body } },
            },
            include: LIST_INCLUDE,
        });
        return this.present(ticket);
    }

    async mine(requesterId: string) {
        const tickets = await this.prisma.supportTicket.findMany({
            where: { requesterId },
            orderBy: { updatedAt: 'desc' },
            include: LIST_INCLUDE,
        });
        return tickets.map((t) => this.present(t));
    }

    // Customers see their own ticket without internal notes; agents see any
    // ticket with everything. A stranger gets 404, not 403, so ticket ids
    // cannot be probed.
    async findOne(id: string, actor: Actor) {
        const agent = isAgent(actor);
        const ticket = await this.prisma.supportTicket.findUnique({
            where: { id },
            include: {
                ...LIST_INCLUDE,
                messages: {
                    where: agent ? undefined : { internal: false },
                    orderBy: { createdAt: 'asc' },
                    include: { author: { select: { id: true, name: true, isSupport: true, isAdmin: true } } },
                },
            },
        });
        if (!ticket || (!agent && ticket.requesterId !== actor.id)) throw new NotFoundException(`Ticket ${id} not found`);
        return this.present(ticket);
    }

    async reply(id: string, actor: Actor, dto: TicketMessageDto) {
        const agent = isAgent(actor);
        const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
        if (!ticket || (!agent && ticket.requesterId !== actor.id)) throw new NotFoundException(`Ticket ${id} not found`);
        if (dto.internal && !agent) throw new ForbiddenException('Only agents can add internal notes');
        if (ticket.status === 'CLOSED') throw new BadRequestException('This ticket is closed. Open a new one and mention ' + ticketRef(ticket.number));

        const internal = dto.internal === true;
        const fromCustomer = !agent || ticket.requesterId === actor.id;

        // the status follows the conversation, so the queue always shows whose turn it is
        let status: TicketStatus = ticket.status;
        if (fromCustomer) status = ticket.status === 'ESCALATED' ? 'ESCALATED' : 'OPEN';
        else if (!internal && ['NEW', 'OPEN'].includes(ticket.status)) status = 'WAITING_ON_CUSTOMER';

        const [message] = await this.prisma.$transaction([
            this.prisma.supportMessage.create({ data: { ticketId: id, authorId: actor.id, body: dto.body, internal } }),
            this.prisma.supportTicket.update({
                where: { id },
                data: {
                    status,
                    // the first public agent reply is what the response target measures
                    ...(!fromCustomer && !internal && !ticket.firstRespondedAt ? { firstRespondedAt: new Date() } : {}),
                    ...(!fromCustomer && !ticket.assigneeId ? { assigneeId: actor.id } : {}),
                },
            }),
        ]);

        if (!fromCustomer && !internal) {
            await this.notifications.create({
                userId: ticket.requesterId,
                type: 'SUPPORT_REPLY',
                title: `Support replied: ${ticketRef(ticket.number)}`,
                body: dto.body.length > 140 ? `${dto.body.slice(0, 137)}...` : dto.body,
                data: { ticketId: id },
            }).catch(() => undefined);
        }
        return message;
    }

    async close(id: string, requesterId: string) {
        const ticket = await this.prisma.supportTicket.findFirst({ where: { id, requesterId } });
        if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
        return this.prisma.supportTicket.update({
            where: { id },
            data: { status: 'CLOSED', resolvedAt: ticket.resolvedAt ?? new Date() },
        });
    }

    // ------------------------------------------------------------ agents

    async queue(filters: { status?: string; priority?: string; assignee?: string; q?: string }, agentId: string) {
        const open: TicketStatus[] = ['NEW', 'OPEN', 'WAITING_ON_CUSTOMER', 'ESCALATED'];
        const q = filters.q?.trim();
        const number = q ? Number(q.replace(/^SUP-/i, '')) : NaN;
        const tickets = await this.prisma.supportTicket.findMany({
            where: {
                status: filters.status === 'ALL' ? undefined : filters.status ? (filters.status as TicketStatus) : { in: open },
                ...(filters.priority ? { priority: filters.priority as TicketPriority } : {}),
                ...(filters.assignee === 'me' ? { assigneeId: agentId } : filters.assignee === 'unassigned' ? { assigneeId: null } : {}),
                ...(q ? {
                    OR: [
                        ...(Number.isInteger(number) ? [{ number }] : []),
                        { subject: { contains: q, mode: 'insensitive' as const } },
                        { requester: { email: { contains: q, mode: 'insensitive' as const } } },
                        { requester: { name: { contains: q, mode: 'insensitive' as const } } },
                    ],
                } : {}),
            },
            // most urgent first, then oldest first within a priority
            orderBy: [{ priority: 'asc' }, { firstResponseDueAt: 'asc' }],
            include: LIST_INCLUDE,
            take: 200,
        });
        return tickets.map((t) => this.present(t));
    }

    async update(id: string, dto: UpdateTicketDto) {
        const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
        if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
        if (dto.assigneeId) {
            const assignee = await this.prisma.user.findUnique({ where: { id: dto.assigneeId }, select: { isSupport: true, isAdmin: true } });
            if (!assignee || (!assignee.isSupport && !assignee.isAdmin)) throw new BadRequestException('Tickets can only be assigned to support agents');
        }
        if (dto.status === 'ESCALATED' && !dto.escalatedTo && !ticket.escalatedTo) {
            throw new BadRequestException('Say which team it is escalated to');
        }
        const resolving = dto.status === 'RESOLVED' || dto.status === 'CLOSED';
        const updated = await this.prisma.supportTicket.update({
            where: { id },
            data: {
                ...(dto.status ? { status: dto.status } : {}),
                ...(dto.priority && dto.priority !== ticket.priority
                    // a re-prioritised ticket that has not been answered gets the new target
                    ? { priority: dto.priority, ...(ticket.firstRespondedAt ? {} : { firstResponseDueAt: firstResponseDue(dto.priority, ticket.createdAt) }) }
                    : {}),
                ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
                ...(dto.escalatedTo !== undefined ? { escalatedTo: dto.escalatedTo } : {}),
                ...(resolving ? { resolvedAt: ticket.resolvedAt ?? new Date() } : dto.status ? { resolvedAt: null } : {}),
            },
            include: LIST_INCLUDE,
        });
        return this.present(updated);
    }

    async stats() {
        const open: TicketStatus[] = ['NEW', 'OPEN', 'WAITING_ON_CUSTOMER', 'ESCALATED'];
        const since = new Date(Date.now() - 30 * 86400000);
        const [byStatus, byPriority, openTickets, answered, resolvedCount] = await Promise.all([
            this.prisma.supportTicket.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
            this.prisma.supportTicket.groupBy({ by: ['priority'], where: { status: { in: open } }, _count: { _all: true }, orderBy: { priority: 'asc' } }),
            this.prisma.supportTicket.findMany({ where: { status: { in: open } }, select: { priority: true, firstResponseDueAt: true, firstRespondedAt: true, createdAt: true } }),
            this.prisma.supportTicket.findMany({
                where: { firstRespondedAt: { not: null }, createdAt: { gte: since } },
                select: { createdAt: true, firstRespondedAt: true, firstResponseDueAt: true },
            }),
            this.prisma.supportTicket.count({ where: { resolvedAt: { gte: since } } }),
        ]);
        const states = openTickets.map((t) => slaState(t).state);
        const minutes = answered.map((t) => (t.firstRespondedAt!.getTime() - t.createdAt.getTime()) / 60000).sort((a, b) => a - b);
        const within = answered.filter((t) => t.firstRespondedAt! <= t.firstResponseDueAt).length;
        return {
            byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
            openByPriority: Object.fromEntries(byPriority.map((r) => [r.priority, r._count._all])),
            breached: states.filter((s) => s === 'breached').length,
            atRisk: states.filter((s) => s === 'at_risk').length,
            last30Days: {
                medianFirstResponseMinutes: minutes.length ? Math.round(minutes[Math.floor(minutes.length / 2)]) : null,
                firstResponseWithinTarget: answered.length ? Math.round((within / answered.length) * 100) : null,
                resolved: resolvedCount,
            },
        };
    }

    agents() {
        return this.prisma.user.findMany({
            where: { OR: [{ isSupport: true }, { isAdmin: true }] },
            select: { id: true, name: true, email: true, isSupport: true, isAdmin: true },
            orderBy: { name: 'asc' },
        });
    }

    // ------------------------------------------------------------ lookups

    searchCustomers(q: string) {
        const term = q.trim();
        if (term.length < 2) return [];
        return this.prisma.user.findMany({
            where: { OR: [{ email: { contains: term, mode: 'insensitive' } }, { name: { contains: term, mode: 'insensitive' } }] },
            select: { id: true, name: true, email: true, isVendor: true, isAdmin: true, isSupport: true, createdAt: true, _count: { select: { orders: true, ticketsRequested: true } } },
            orderBy: { name: 'asc' },
            take: 20,
        });
    }

    // Everything an agent needs to answer "what's going on with my account"
    // without asking the customer to repeat themselves.
    async customer(id: string) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            select: {
                id: true, name: true, email: true, isVendor: true, isAdmin: true, isSupport: true, createdAt: true,
                addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] },
                vendors: { select: { id: true, name: true, slug: true, isApproved: true, payoutsEnabled: true } },
                orders: {
                    orderBy: { createdAt: 'desc' },
                    take: 20,
                    select: {
                        id: true, status: true, total: true, createdAt: true,
                        vendorOrders: { select: { id: true, status: true, subtotal: true, vendor: { select: { name: true } } } },
                    },
                },
                ticketsRequested: { orderBy: { updatedAt: 'desc' }, take: 20, include: LIST_INCLUDE },
                notifications: { orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, title: true, createdAt: true, readAt: true } },
                cart: { select: { items: { select: { id: true, quantity: true, product: { select: { name: true } } } } } },
                _count: { select: { reviews: true, refreshTokens: true } },
            },
        });
        if (!user) throw new NotFoundException(`User with ID ${id} not found`);
        return {
            ...user,
            orders: user.orders.map((o) => ({ ...o, ref: orderRef(o.id) })),
            ticketsRequested: user.ticketsRequested.map((t) => this.present(t)),
            // signed-in sessions right now (one refresh token per device)
            activeSessions: user._count.refreshTokens,
        };
    }

    // Find an order by the reference the customer quotes (NV-1A2B3C) or its id
    async order(reference: string) {
        const ref = reference.trim();
        const suffix = ref.replace(/^NV-/i, '').toLowerCase();
        const order = await this.prisma.order.findFirst({
            where: suffix.length >= 6 && suffix.length < 20 ? { id: { endsWith: suffix } } : { id: ref },
            include: {
                buyer: { select: { id: true, name: true, email: true } },
                items: true,
                payments: { select: { id: true, status: true, amount: true, stripePaymentIntentId: true, createdAt: true } },
                vendorOrders: {
                    include: {
                        vendor: { select: { id: true, name: true, slug: true, payoutsEnabled: true } },
                        items: { select: { id: true, productName: true, variantName: true, quantity: true, unitPrice: true } },
                    },
                },
                supportTickets: { include: LIST_INCLUDE, orderBy: { createdAt: 'desc' } },
            },
        });
        if (!order) throw new NotFoundException(`No order matches ${reference}`);
        return { ...order, ref: orderRef(order.id), supportTickets: order.supportTickets.map((t) => this.present(t)) };
    }
}
