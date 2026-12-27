import { BullModule } from "@nestjs/bullmq";
import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DiscoveryModule } from "@nestjs/core";
import { DefaultJobOptions } from "bullmq";

import { buildRedisOptions } from "@shared/infrastructure/redis/redis.config";

import { WorkerShutdown } from "./worker-shutdown.service";

const DAY_IN_SECONDS = 24 * 60 * 60;

/** By default BullMQ does not retry and keeps finished jobs forever, which would fill Redis. */
const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 1000 },
  removeOnComplete: { age: DAY_IN_SECONDS, count: 1000 },
  removeOnFail: { age: 7 * DAY_IN_SECONDS },
};

/**
 * The connection and the job options of all queues. Modules add theirs with registerQueue. It is
 * global, because every JobProcessor needs WorkerShutdown.
 */
@Global()
@Module({
  imports: [
    DiscoveryModule,
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: buildRedisOptions(config),
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      }),
    }),
  ],
  providers: [WorkerShutdown],
  exports: [WorkerShutdown],
})
export class QueueModule {}
