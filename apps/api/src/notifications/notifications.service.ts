import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationType } from '../../generated/prisma/enums';
import { paginate } from '../common/dto/paginated';
import { FindNotificationsQueryDto } from './dto/find-notifications-query.dto';

export interface CreateNotificationArgs {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, string>;
}

@Injectable()
export class NotificationsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: NotificationsGateway,
    ) {}

    // Write first, push second. The row is the source of truth; the socket is a
    // delivery optimisation. Pushing first would mean a connected client could show
    // a notification that was never persisted and vanishes on refresh.
    async create(args: CreateNotificationArgs) {
        const notification = await this.prisma.notification.create({
            data: {
                userId: args.userId,
                type: args.type,
                title: args.title,
                body: args.body,
                data: args.data ?? undefined,
            },
        });

        this.gateway.pushToUser(args.userId, 'notification', notification);

        return notification;
    }

    // createMany does not return rows, and each recipient needs their own payload to
    // push, so a handful of creates in a transaction is the honest trade here. The
    // vendor count per order is small and bounded by the cart.
    async createMany(items: CreateNotificationArgs[]) {
        const created = await this.prisma.$transaction(
            items.map((item) =>
                this.prisma.notification.create({
                    data: {
                        userId: item.userId,
                        type: item.type,
                        title: item.title,
                        body: item.body,
                        data: item.data ?? undefined,
                    },
                }),
            ),
        );

        for (const notification of created) {
            this.gateway.pushToUser(notification.userId, 'notification', notification);
        }

        return created;
    }

    async findAllForUser(userId: string, query: FindNotificationsQueryDto) {
        const { page, limit } = query;
        const where = {
            userId,
            ...(query.unreadOnly === 'true' ? { readAt: null } : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.notification.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.notification.count({ where }),
        ]);

        return paginate(data, total, page, limit);
    }

    unreadCount(userId: string) {
        return this.prisma.notification.count({ where: { userId, readAt: null } });
    }

    // updateMany scoped by userId, so a caller cannot mark someone else's
    // notification read by guessing an id - and a count of 0 is the 404
    async markRead(userId: string, id: string) {
        const result = await this.prisma.notification.updateMany({
            where: { id, userId, readAt: null },
            data: { readAt: new Date() },
        });

        if (result.count === 0) {
            // either it does not exist, is not theirs, or was already read; the
            // already-read case is not an error, so check which it was
            const exists = await this.prisma.notification.findFirst({
                where: { id, userId },
            });
            if (!exists) throw new NotFoundException(`Notification with ID ${id} not found`);
            return exists;
        }

        return this.prisma.notification.findFirstOrThrow({ where: { id, userId } });
    }

    async markAllRead(userId: string) {
        const result = await this.prisma.notification.updateMany({
            where: { userId, readAt: null },
            data: { readAt: new Date() },
        });

        return { marked: result.count };
    }
}
