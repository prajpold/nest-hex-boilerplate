import { OnWorkerEvent, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger, OnModuleDestroy } from "@nestjs/common";
import { Job } from "bullmq";

import { describeError } from "@shared/infrastructure/redis/describe-error";

import { WorkerShutdown } from "./worker-shutdown.service";

/**
 * Base class of all job processors. BullMQ does not log failed jobs, so this class does. It leaves
 * out the job data, because it can contain personal data.
 */
export abstract class JobProcessor extends WorkerHost implements OnModuleDestroy {
  protected readonly logger = new Logger(this.constructor.name);

  /** A property, so subclasses do not have to pass it to the constructor. */
  @Inject(WorkerShutdown)
  private readonly workerShutdown!: WorkerShutdown;

  /** Runs after every failed attempt. BullMQ passes no job when it cannot load it any more. */
  @OnWorkerEvent("failed")
  logFailedJob(job: Job | undefined, error: Error): void {
    this.logger.error(
      `Job failed: queue=${this.worker.name} name=${job?.name} id=${job?.id} attemptsMade=${job?.attemptsMade}`,
      error.stack ?? String(error),
    );
  }

  @OnWorkerEvent("error")
  logWorkerError(error: Error): void {
    this.logger.error(
      `Worker error: queue=${this.worker.name} error=${describeError(error)}`,
      error.stack ?? String(error),
    );
  }

  /**
   * Waits for the running jobs. @nestjs/bullmq closes the workers only in onApplicationShutdown,
   * together with the database connection that the jobs may still need. Nest calls this hook module
   * by module and waits each time, so the first call closes the workers of all modules. Otherwise
   * the workers of the later modules would still start new jobs.
   */
  async onModuleDestroy(): Promise<void> {
    await this.workerShutdown.closeAll();
  }
}
