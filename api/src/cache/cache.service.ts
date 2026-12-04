import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { CacheNamespace, itemKey, listKey, versionKey } from './cache-keys';

@Injectable()
export class CacheService {
    private readonly logger = new Logger(CacheService.name);

    constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}

    // Every read and write goes through this. A cache is an optimisation, never a
    // dependency: if Redis is down, a thrown error here would take the whole
    // catalogue down with it, so failures are logged and treated as a miss.
    private async safe<T>(operation: string, fn: () => Promise<T>): Promise<T | undefined> {
        try {
            return await fn();
        } catch (error) {
            this.logger.warn(`cache ${operation} failed: ${(error as Error).message}`);
            return undefined;
        }
    }

    private async version(namespace: CacheNamespace): Promise<number> {
        const current = await this.safe('get-version', () =>
            this.cache.get<number>(versionKey(namespace)),
        );
        return current ?? 1;
    }

    // Bumping the version orphans every key in the namespace at once - see the
    // comment in cache-keys.ts for why this beats scanning for keys to delete.
    async invalidate(namespace: CacheNamespace): Promise<void> {
        await this.safe('invalidate', async () => {
            const next = (await this.version(namespace)) + 1;
            // no TTL on the counter: if it expired, stale keys at the old version
            // would become reachable again
            await this.cache.set(versionKey(namespace), next, 0);
            this.logger.debug(`${namespace} cache invalidated, now v${next}`);
        });
    }

    // Read-through: on a miss the factory runs, its result is cached, and the
    // caller cannot tell the difference. Note the factory runs OUTSIDE safe(),
    // so a genuine database error still propagates as it should.
    async wrapList<T>(
        namespace: CacheNamespace,
        query: Record<string, unknown>,
        ttlSeconds: number,
        factory: () => Promise<T>,
    ): Promise<T> {
        const version = await this.version(namespace);
        const key = listKey(namespace, version, query);

        const hit = await this.safe('get', () => this.cache.get<T>(key));
        if (hit !== undefined && hit !== null) return hit;

        const fresh = await factory();
        await this.safe('set', () => this.cache.set(key, fresh, ttlSeconds * 1000));
        return fresh;
    }

    async wrapItem<T>(
        namespace: CacheNamespace,
        id: string,
        ttlSeconds: number,
        factory: () => Promise<T>,
    ): Promise<T> {
        const version = await this.version(namespace);
        const key = itemKey(namespace, version, id);

        const hit = await this.safe('get', () => this.cache.get<T>(key));
        if (hit !== undefined && hit !== null) return hit;

        const fresh = await factory();
        await this.safe('set', () => this.cache.set(key, fresh, ttlSeconds * 1000));
        return fresh;
    }
}
