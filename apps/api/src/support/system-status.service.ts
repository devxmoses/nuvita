import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../uploads/storage.service';
import { QUEUE_EMAIL, QUEUE_MAINTENANCE, QUEUE_PAYOUTS } from '../queues/queue-names';
import { PaymentsService } from '../payments/payments.service';

export type CheckState = 'ok' | 'degraded' | 'down' | 'not_configured';

export interface Check {
    name: string;
    state: CheckState;
    latencyMs?: number;
    detail: string;
}

// The first screen a support agent opens when several customers report the
// same thing: is it us? Each dependency is probed with a short timeout, so one
// hung service shows as "down" instead of hanging the status page itself.
@Injectable()
export class SystemStatusService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly storage: StorageService,
        private readonly config: ConfigService,
        private readonly payments: PaymentsService,
        @InjectQueue(QUEUE_EMAIL) private readonly email: Queue,
        @InjectQueue(QUEUE_PAYOUTS) private readonly payouts: Queue,
        @InjectQueue(QUEUE_MAINTENANCE) private readonly maintenance: Queue,
    ) {}

    private async timed<T>(fn: () => Promise<T>, timeoutMs = 4000): Promise<{ value?: T; ms: number; error?: string }> {
        const started = Date.now();
        try {
            const value = await Promise.race([
                fn(),
                new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`no answer within ${timeoutMs}ms`)), timeoutMs)),
            ]);
            return { value, ms: Date.now() - started };
        } catch (error) {
            return { ms: Date.now() - started, error: (error as Error).message };
        }
    }

    async status() {
        const checks: Check[] = [];

        const db = await this.timed(() => this.prisma.$queryRaw`SELECT 1`);
        checks.push({
            name: 'Database',
            state: db.error ? 'down' : db.ms > 1500 ? 'degraded' : 'ok',
            latencyMs: db.ms,
            detail: db.error ?? (db.ms > 1500 ? 'Responding slowly - pages will load slowly' : 'Responding normally'),
        });

        if (!this.config.get<string>('REDIS_URL')) {
            checks.push({ name: 'Queues and cache (Redis)', state: 'not_configured', detail: 'REDIS_URL is not set: emails do not send and the cache is per-process' });
        } else {
            for (const [label, queue] of [['Email queue', this.email], ['Payout queue', this.payouts], ['Maintenance queue', this.maintenance]] as const) {
                const counts = await this.timed(() => queue.getJobCounts('waiting', 'active', 'delayed', 'failed'));
                const c = counts.value;
                checks.push({
                    name: label,
                    state: counts.error ? 'down' : (c?.failed ?? 0) > 0 || (c?.waiting ?? 0) > 50 ? 'degraded' : 'ok',
                    latencyMs: counts.ms,
                    detail: counts.error ?? `${c?.waiting ?? 0} waiting · ${c?.active ?? 0} active · ${c?.delayed ?? 0} delayed · ${c?.failed ?? 0} failed`,
                });
            }
        }

        checks.push(this.storage.isConfigured()
            ? { name: 'File storage', state: 'ok', detail: 'Bucket configured: image and logo uploads available' }
            : { name: 'File storage', state: 'not_configured', detail: 'No bucket configured: uploads answer 400, seeded photos still show' });

        const mode = this.payments.mode();
        checks.push({
            name: 'Payments',
            state: mode === 'disabled' ? 'not_configured' : 'ok',
            detail: mode === 'stripe' ? 'Card payments through Stripe' : mode === 'demo' ? 'Demo mode: orders are paid without a card' : 'No Stripe key: orders cannot be paid',
        });

        const states = checks.map((c) => c.state);
        const overall: CheckState = states.includes('down') ? 'down' : states.includes('degraded') ? 'degraded' : 'ok';
        return { overall, checkedAt: new Date().toISOString(), uptimeSeconds: Math.round(process.uptime()), checks };
    }
}
