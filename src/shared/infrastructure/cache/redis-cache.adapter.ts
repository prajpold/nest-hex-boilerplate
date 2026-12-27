import { Logger, OnApplicationShutdown } from "@nestjs/common";
import { Redis } from "ioredis";

import { Cache } from "@shared/application/ports/cache.port";

/** Separates the entries from the keys of BullMQ, which start with "bull:". */
const KEY_PREFIX = "cache:";

/** An error of a refused connection can have no message, only a code. */
const describe = (error: unknown): string => {
  const { message, code } = error as Partial<NodeJS.ErrnoException>;
  return message || code || String(error);
};

/** Logs the errors of Redis instead of throwing them, so an outage does not break requests. */
export class RedisCache implements Cache, OnApplicationShutdown {
  private readonly logger = new Logger(RedisCache.name);

  constructor(private readonly client: Redis) {
    // Without a listener ioredis prints connection errors to the console.
    client.on("error", (error) => this.logger.warn(`Redis connection: ${describe(error)}`));
  }

  async get<T>(key: string): Promise<T | undefined> {
    try {
      const value = await this.client.get(KEY_PREFIX + key);
      return value === null ? undefined : (JSON.parse(value) as T);
    } catch (error) {
      this.warn("get", key, error);
      return undefined;
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.client.set(KEY_PREFIX + key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (error) {
      this.warn("set", key, error);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.del(KEY_PREFIX + key);
    } catch (error) {
      this.warn("delete", key, error);
    }
  }

  onApplicationShutdown(): void {
    this.client.disconnect();
  }

  private warn(operation: string, key: string, error: unknown): void {
    this.logger.warn(`Cache ${operation} of "${key}" failed: ${describe(error)}`);
  }
}
