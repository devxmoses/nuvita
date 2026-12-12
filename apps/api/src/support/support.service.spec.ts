import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SupportService } from './support.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('SupportService', () => {
    let service: SupportService;
    let prisma: any;
    let notifications: { create: jest.Mock };

    const TICKET = {
        id: 't1', number: 1001, requesterId: 'cust', status: 'NEW', priority: 'P2', assigneeId: null,
        firstRespondedAt: null, firstResponseDueAt: new Date(Date.now() + 3600_000), createdAt: new Date(), resolvedAt: null, escalatedTo: null,
    };
    const CUSTOMER = { id: 'cust' };
    const AGENT = { id: 'agent', isSupport: true };

    beforeEach(async () => {
        prisma = {
            order: { findFirst: jest.fn().mockResolvedValue({ id: 'o1' }) },
            supportTicket: {
                create: jest.fn((args) => ({ ...TICKET, ...args.data, orderId: args.data.orderId ?? null })),
                findUnique: jest.fn().mockResolvedValue(TICKET),
                findFirst: jest.fn().mockResolvedValue(TICKET),
                update: jest.fn((args) => ({ ...TICKET, ...args.data })),
                findMany: jest.fn().mockResolvedValue([]),
            },
            supportMessage: { create: jest.fn((args) => ({ id: 'm1', ...args.data })) },
            user: { findUnique: jest.fn() },
            $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
        };
        notifications = { create: jest.fn().mockResolvedValue({}) };
        const module = await Test.createTestingModule({
            providers: [SupportService, { provide: PrismaService, useValue: prisma }, { provide: NotificationsService, useValue: notifications }],
        }).compile();
        service = module.get(SupportService);
    });

    describe('create', () => {
        it('derives the priority and response target, and stores the first message', async () => {
            const ticket = await service.create('cust', { subject: 'Charged but order pending', category: 'PAYMENT', impact: 'BLOCKED', body: 'My card was charged and the order says awaiting payment.' });

            const data = prisma.supportTicket.create.mock.calls[0][0].data;
            expect(data.priority).toBe('P1');
            expect(data.firstResponseDueAt.getTime() - Date.now()).toBeGreaterThan(59 * 60_000);
            expect(data.messages.create).toEqual({ authorId: 'cust', body: expect.stringContaining('charged') });
            expect(ticket.ref).toBe('SUP-1001');
        });

        it("refuses to attach someone else's order", async () => {
            prisma.order.findFirst.mockResolvedValue(null);
            await expect(service.create('cust', { subject: 'x'.repeat(5), category: 'ORDER', impact: 'QUESTION', body: 'about an order', orderId: 'other' }))
                .rejects.toThrow(NotFoundException);
        });
    });

    describe('reading and replying', () => {
        it("hides another customer's ticket as not found", async () => {
            await expect(service.findOne('t1', { id: 'stranger' })).rejects.toThrow(NotFoundException);
        });

        it('never lets a customer post an internal note', async () => {
            await expect(service.reply('t1', CUSTOMER, { body: 'hi', internal: true })).rejects.toThrow(ForbiddenException);
        });

        it("an agent's first public reply stamps the response time, assigns, waits on the customer and notifies them", async () => {
            await service.reply('t1', AGENT, { body: 'Thanks - looking now.' });

            const data = prisma.supportTicket.update.mock.calls[0][0].data;
            expect(data.status).toBe('WAITING_ON_CUSTOMER');
            expect(data.firstRespondedAt).toBeInstanceOf(Date);
            expect(data.assigneeId).toBe('agent');
            expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'cust', type: 'SUPPORT_REPLY' }));
        });

        it('an internal note neither counts as a response nor notifies the customer', async () => {
            await service.reply('t1', AGENT, { body: 'Checked Stripe: intent succeeded.', internal: true });

            const data = prisma.supportTicket.update.mock.calls[0][0].data;
            expect(data.firstRespondedAt).toBeUndefined();
            expect(data.status).toBe('NEW');
            expect(notifications.create).not.toHaveBeenCalled();
        });

        it('a customer reply puts the ticket back in the open queue', async () => {
            prisma.supportTicket.findUnique.mockResolvedValue({ ...TICKET, status: 'WAITING_ON_CUSTOMER' });
            await service.reply('t1', CUSTOMER, { body: 'Still not arrived.' });
            expect(prisma.supportTicket.update.mock.calls[0][0].data.status).toBe('OPEN');
        });

        it('refuses replies on a closed ticket', async () => {
            prisma.supportTicket.findUnique.mockResolvedValue({ ...TICKET, status: 'CLOSED' });
            await expect(service.reply('t1', CUSTOMER, { body: 'hello?' })).rejects.toThrow(BadRequestException);
        });
    });

    describe('agent updates', () => {
        it('requires a team when escalating', async () => {
            await expect(service.update('t1', { status: 'ESCALATED' })).rejects.toThrow(/which team/);
        });

        it('only assigns to support agents', async () => {
            prisma.user.findUnique.mockResolvedValue({ isSupport: false, isAdmin: false });
            await expect(service.update('t1', { assigneeId: 'cust' })).rejects.toThrow(/support agents/);
        });

        it('moves the response target when an unanswered ticket is re-prioritised', async () => {
            await service.update('t1', { priority: 'P1' });
            const data = prisma.supportTicket.update.mock.calls[0][0].data;
            expect(data.priority).toBe('P1');
            expect(data.firstResponseDueAt.getTime()).toBe(TICKET.createdAt.getTime() + 60 * 60_000);
        });

        it('records when a ticket was resolved', async () => {
            await service.update('t1', { status: 'RESOLVED' });
            expect(prisma.supportTicket.update.mock.calls[0][0].data.resolvedAt).toBeInstanceOf(Date);
        });
    });
});
