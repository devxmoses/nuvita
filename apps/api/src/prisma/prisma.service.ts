import { Injectable,OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as net from 'node:net';

// Hosted Postgres (Neon) resolves to several IPv4 and IPv6 addresses. Node tries
// them in turn but gives each only 250ms, which a slow or distant network cannot
// meet, so new connections intermittently fail with ETIMEDOUT and the page errors
// until a retry. 3s per address removed the failures entirely in testing.
net.setDefaultAutoSelectFamilyAttemptTimeout(
    Number(process.env.DATABASE_CONNECT_ATTEMPT_MS ?? 3000),
);
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(){
    const adapter = new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        // Few, long-lived connections. Opening many TLS connections to a distant
        // hosted database at once times out on a slow network (20 at once failed
        // against Neon; 8 never did), while queued queries just wait their turn.
        max: Number(process.env.DATABASE_POOL_SIZE ?? 8),
        keepAlive: true,
        connectionTimeoutMillis: 20_000,
    });
    // Reads with relations run as an internal transaction in Prisma 7, and the
    // default 2s wait for a connection is too short for a busy page against a
    // hosted database; these defaults also apply to explicit $transaction calls.
    super({ adapter, transactionOptions: { maxWait: 10_000, timeout: 20_000 } });
  }
  
  async onModuleInit() {
    await this.$connect();
  };

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
