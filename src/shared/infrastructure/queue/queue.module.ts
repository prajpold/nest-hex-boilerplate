import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DefaultJobOptions } from "bullmq";

import { buildRedisOptions } from "@shared/infrastructure/redis/redis.config";

const DAY_IN_SECONDS = 24 * 60 * 60;

/** By default BullMQ does not retry and keeps finished jobs forever, which would fill Redis. */
const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 1000 },
  removeOnComplete: { age: DAY_IN_SECONDS, count: 1000 },
  removeOnFail: { age: 7 * DAY_IN_SECONDS },
};

/** The connection and the job options of all queues. Modules add theirs with registerQueue. */
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: buildRedisOptions(config),
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      }),
    }),
  ],
})
export class QueueModule {}
