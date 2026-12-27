import { INestApplicationContext } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { CACHE, Cache } from "@shared/application/ports/cache.port";
import redisConfig from "@shared/config/redis.config";
import { CacheModule } from "@shared/infrastructure/cache/cache.module";

import { TestApp, createTestApp } from "./support/test-app";

describe("Cache (e2e)", () => {
  const key = `test:${crypto.randomUUID()}`;
  let testApp: TestApp;
  let cache: Cache;
  /** Has its own connection, like a second instance of the application. */
  let otherInstance: INestApplicationContext;
  let otherCache: Cache;

  beforeAll(async () => {
    testApp = await createTestApp();
    cache = testApp.app.get<Cache>(CACHE);
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, load: [redisConfig] }), CacheModule],
    }).compile();
    otherInstance = await moduleRef.init();
    otherCache = otherInstance.get<Cache>(CACHE);
    // The application starts without waiting for Redis, and until then the cache is empty.
    await vi.waitFor(
      async () => {
        await cache.set(key, "connected", 10);
        expect(await cache.get(key)).toBe("connected");
        expect(await otherCache.get(key)).toBe("connected");
      },
      { timeout: 10_000 },
    );
  });

  afterAll(async () => {
    await cache?.delete(key);
    await otherInstance?.close();
    await testApp?.close();
  });

  it("returns a stored value", async () => {
    await cache.set(key, { name: "Ann", tags: ["a", "b"] }, 10);

    expect(await cache.get(key)).toEqual({ name: "Ann", tags: ["a", "b"] });
  });

  it("shares a stored value with another instance", async () => {
    await cache.set(key, { name: "Eve" }, 10);

    expect(otherCache).not.toBe(cache);
    expect(await otherCache.get(key)).toEqual({ name: "Eve" });
  });

  it("returns no value after a delete", async () => {
    await cache.set(key, "value", 10);
    await cache.delete(key);

    expect(await cache.get(key)).toBeUndefined();
  });

  it("returns no value after the lifetime ends", async () => {
    await cache.set(key, "value", 1);
    expect(await cache.get(key)).toBe("value");

    await vi.waitFor(async () => expect(await cache.get(key)).toBeUndefined(), {
      timeout: 3000,
      interval: 100,
    });
  });
});
