import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt?: number;
}

/**
 * Redis-backed cache/session store with an in-memory fallback so the API can
 * still serve logins when Redis is unreachable (for example on a single
 * instance host without Redis configured). In-memory sessions do not survive
 * restarts or scale across instances.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private useMemory = false;
  private readonly memoryStore = new Map<string, MemoryEntry>();
  private readonly memorySets = new Map<string, Set<string>>();

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const url = this.configService.get<string>('REDIS_URL', '').trim();
    const host = this.configService.get<string>('REDIS_HOST', '127.0.0.1');
    const port = Number(this.configService.get<string>('REDIS_PORT', '6379'));
    const password = this.configService.get<string>('REDIS_PASSWORD', '') || undefined;
    const db = Number(this.configService.get<string>('REDIS_DB', '0'));
    const allowMemoryFallback =
      this.configService.get<string>('REDIS_FALLBACK_MEMORY', 'true') !== 'false';

    if (allowMemoryFallback && !url) {
      // If Redis is down and no explicit URL is configured, keep trying in
      // the background but serve from memory after the first failure.
    }

    const options = {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      retryStrategy(times: number) {
        // Exponential backoff capped at 5s, keep reconnecting indefinitely.
        return Math.min(times * 250, 5000);
      },
    };

    this.client = url
      ? new Redis(url, options)
      : new Redis({ host, port, password, db, ...options });

    this.client.on('connect', () => {
      this.useMemory = false;
      this.logger.log(url ? 'Connected to Redis (REDIS_URL)' : `Connected to Redis at ${host}:${port} (db ${db})`);
    });

    this.client.on('error', (err) => {
      if (allowMemoryFallback && this.useMemory) return;
      this.logger.warn(`Redis connection warning: ${err.message}`);
      if (allowMemoryFallback) {
        this.logger.warn(
          'Redis unreachable: falling back to in-memory session/cache store. Sessions reset on restart.'
        );
        this.useMemory = true;
      }
    });

    this.client.connect().catch((err) => {
      this.logger.warn(`Initial Redis connect deferred: ${err.message}`);
      if (allowMemoryFallback) this.useMemory = true;
    });
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  private readMemory(key: string): string | null {
    const entry = this.memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== undefined && Date.now() >= entry.expiresAt) {
      this.memoryStore.delete(key);
      return null;
    }
    return entry.value;
  }

  async getJson<T>(key: string): Promise<T | null> {
    let raw: string | null;
    if (this.useMemory || !this.client) {
      raw = this.readMemory(key);
    } else {
      try {
        raw = await this.client.get(key);
      } catch (err) {
        if (!this.useMemory) {
          this.useMemory = true;
          this.logger.warn('Redis read failed: using in-memory fallback.');
        }
        raw = this.readMemory(key);
      }
    }
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (this.useMemory || !this.client) {
      this.memoryStore.set(key, {
        value: serialized,
        expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : undefined,
      });
      return;
    }
    try {
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, serialized, 'EX', Math.floor(ttlSeconds));
      } else {
        await this.client.set(key, serialized);
      }
    } catch {
      this.useMemory = true;
      this.memoryStore.set(key, {
        value: serialized,
        expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : undefined,
      });
    }
  }

  async del(key: string): Promise<void> {
    this.memoryStore.delete(key);
    this.memorySets.delete(key);
    if (this.useMemory || !this.client) return;
    try {
      await this.client.del(key);
    } catch {
      this.useMemory = true;
    }
  }

  async sAdd(key: string, value: string): Promise<void> {
    if (this.useMemory || !this.client) {
      const set = this.memorySets.get(key) || new Set<string>();
      set.add(value);
      this.memorySets.set(key, set);
      return;
    }
    try {
      await this.client.sadd(key, value);
    } catch {
      this.useMemory = true;
      const set = this.memorySets.get(key) || new Set<string>();
      set.add(value);
      this.memorySets.set(key, set);
    }
  }

  async sMembers(key: string): Promise<string[]> {
    if (this.useMemory || !this.client) {
      return [...(this.memorySets.get(key) || new Set<string>())];
    }
    try {
      return await this.client.smembers(key);
    } catch {
      this.useMemory = true;
      return [...(this.memorySets.get(key) || new Set<string>())];
    }
  }

  async ping(): Promise<string> {
    if (this.useMemory || !this.client) return 'memory';
    try {
      return await this.client.ping();
    } catch {
      return 'memory';
    }
  }
}
