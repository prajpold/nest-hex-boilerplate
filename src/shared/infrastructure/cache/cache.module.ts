import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";

import { CACHE } from "@shared/application/ports/cache.port";
import { buildRedisOptions } from "@shared/infrastructure/redis/redis.config";

import { RedisCache } from "./redis-cache.adapter";

@Global()
@Module({
  providers: [
    {
      provide: CACHE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new RedisCache(
          new Redis({
            ...buildRedisOptions(config),
            // During an outage commands fail fast, so requests do not wait for the cache.
            enableOfflineQueue: false,
            maxRetriesPerRequest: 1,
            commandTimeout: 1000,
          }),
        ),
    },
  ],
  exports: [CACHE],
})
export class CacheModule {}
