import { WorkerHost } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { DiscoveryService } from "@nestjs/core";

/** Closes the workers of all modules of this application together. */
@Injectable()
export class WorkerShutdown {
  constructor(private readonly discovery: DiscoveryService) {}

  /**
   * All workers stop taking jobs at once, then the running jobs finish. Closing a worker again
   * waits for the first close, so every processor can call this.
   */
  async closeAll(): Promise<void> {
    const hosts = this.discovery
      .getProviders()
      .map(({ instance }): unknown => instance)
      .filter((instance) => instance instanceof WorkerHost);

    await Promise.all(hosts.map(async ({ worker }) => worker.close()));
  }
}
