import { Logger } from "@nestjs/common";
import { Redis } from "ioredis";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RedisCache } from "./redis-cache.adapter";

describe("RedisCache", () => {
  const logWarning = vi.spyOn(Logger.prototype, "warn");
  const client = { get: vi.fn(), set: vi.fn(), del: vi.fn(), on: vi.fn(), disconnect: vi.fn() };
  let cache: RedisCache;

  beforeEach(() => {
    vi.resetAllMocks();
    logWarning.mockReturnValue(undefined);
    cache = new RedisCache(client as unknown as Redis);
  });

  it("stores a value as JSON under the prefix and with the lifetime", async () => {
    await cache.set("user:1", { name: "Ann" }, 60);

    expect(client.set).toHaveBeenCalledWith("cache:user:1", '{"name":"Ann"}', "EX", 60);
  });

  it("reads a value under the prefix", async () => {
    client.get.mockResolvedValue('{"name":"Ann"}');

    expect(await cache.get("user:1")).toEqual({ name: "Ann" });
    expect(client.get).toHaveBeenCalledWith("cache:user:1");
  });

  it("deletes a value under the prefix", async () => {
    await cache.delete("user:1");

    expect(client.del).toHaveBeenCalledWith("cache:user:1");
  });

  it("distinguishes a cached null from a missing value", async () => {
    await cache.set("nothing", null, 60);
    expect(client.set).toHaveBeenCalledWith("cache:nothing", "null", "EX", 60);

    client.get.mockResolvedValueOnce("null").mockResolvedValueOnce(null);
    expect(await cache.get("nothing")).toBeNull();
    expect(await cache.get("nothing")).toBeUndefined();
    expect(logWarning).not.toHaveBeenCalled();
  });

  it.each([
    ["get", () => cache.get("key")],
    ["set", () => cache.set("key", "value", 60)],
    ["delete", () => cache.delete("key")],
  ])("logs a warning when %s is rejected", async (operation, run) => {
    for (const command of [client.get, client.set, client.del]) {
      command.mockRejectedValue(new Error("Command timed out"));
    }

    expect(await run()).toBeUndefined();
    expect(logWarning).toHaveBeenCalledExactlyOnceWith(
      `Cache ${operation} of "key" failed: Command timed out`,
    );
  });

  it("treats a value that is not JSON as missing", async () => {
    client.get.mockResolvedValue("{broken");

    expect(await cache.get("key")).toBeUndefined();
    expect(logWarning).toHaveBeenCalledOnce();
  });

  it("logs connection errors, also without a message", () => {
    const [event, listener] = client.on.mock.calls[0] as [string, (error: Error) => void];
    expect(event).toBe("error");

    listener(Object.assign(new AggregateError([]), { code: "ECONNREFUSED" }));
    expect(logWarning).toHaveBeenCalledWith("Redis connection: ECONNREFUSED");
  });

  it("disconnects when the application stops", () => {
    cache.onApplicationShutdown();

    expect(client.disconnect).toHaveBeenCalledOnce();
  });
});
