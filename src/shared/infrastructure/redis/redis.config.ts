import { ConfigService } from "@nestjs/config";
import { RedisOptions } from "ioredis";

/** The server that the cache and the queues share. Each of them adds its own client options. */
export const buildRedisOptions = (
  config: ConfigService,
): Pick<RedisOptions, "host" | "port" | "password"> => ({
  host: config.getOrThrow<string>("redis.host"),
  port: config.getOrThrow<number>("redis.port"),
  password: config.get<string>("redis.password"),
});
