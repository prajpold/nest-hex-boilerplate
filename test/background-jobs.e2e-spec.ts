import { BullModule, Processor, getQueueToken } from "@nestjs/bullmq";
import { INestApplicationContext, Logger } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { Job, Queue, QueueEvents } from "bullmq";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import redisConfig from "@shared/config/redis.config";
import { JobProcessor } from "@shared/infrastructure/queue/job-processor.base";
import { QueueModule } from "@shared/infrastructure/queue/queue.module";

const QUEUE = `test-${crypto.randomUUID()}`;
const FAST_RETRY = { backoff: { type: "fixed", delay: 10 } };

const work = vi.fn<(job: Job) => Promise<unknown>>();

@Processor(QUEUE)
class TestProcessor extends JobProcessor {
  process(job: Job): Promise<unknown> {
    return work(job);
  }
}

const createApp = async (): Promise<INestApplicationContext> => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, load: [redisConfig] }),
      QueueModule,
      BullModule.registerQueue({ name: QUEUE }),
    ],
    providers: [TestProcessor],
  }).compile();

  return moduleRef.init();
};

describe("Background jobs (e2e)", () => {
  const logError = vi.spyOn(Logger.prototype, "error");
  let app: INestApplicationContext;
  let queue: Queue;
  let events: QueueEvents;
  /** Has its own connection, so it works also after the application closes. */
  let inspector: Queue;

  beforeAll(async () => {
    app = await createApp();
    queue = app.get<Queue>(getQueueToken(QUEUE));
    inspector = new Queue(QUEUE, { connection: queue.opts.connection });
    events = new QueueEvents(QUEUE, { connection: queue.opts.connection });
    await events.waitUntilReady();
  });

  beforeEach(() => {
    work.mockReset();
    logError.mockReset().mockReturnValue(undefined);
  });

  afterAll(async () => {
    await app?.close();
    await events?.close();
    await inspector?.obliterate({ force: true });
    await inspector?.close();
  });

  it("runs a job with its data and the default options", async () => {
    work.mockResolvedValue("done");

    const job = await queue.add("greet", { name: "Ann" });

    expect(await job.waitUntilFinished(events)).toBe("done");
    expect(work).toHaveBeenCalledOnce();
    expect(work.mock.calls[0][0]).toMatchObject({ name: "greet", data: { name: "Ann" } });
    expect(job.opts).toMatchObject({
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: { age: 86_400, count: 1000 },
      removeOnFail: { age: 604_800 },
    });
  });

  it("completes a job that fails twice on the third attempt", async () => {
    work
      .mockRejectedValueOnce(new Error("first"))
      .mockRejectedValueOnce(new Error("second"))
      .mockResolvedValue("done");

    const job = await queue.add("unstable", {}, FAST_RETRY);

    expect(await job.waitUntilFinished(events)).toBe("done");
    expect(work).toHaveBeenCalledTimes(3);
    expect(await job.getState()).toBe("completed");
  });

  it("keeps a job that always fails and logs every attempt without the data", async () => {
    work.mockRejectedValue(new Error("no connection"));

    const job = await queue.add("broken", { token: "secret-in-data" }, FAST_RETRY);

    await expect(job.waitUntilFinished(events)).rejects.toThrow("no connection");
    expect(await job.getState()).toBe("failed");
    expect(work).toHaveBeenCalledTimes(3);
    // The worker emits its event after Redis has already published the result.
    await vi.waitFor(() => expect(logError).toHaveBeenCalledTimes(3));
    for (const [index, [message, stack]] of logError.mock.calls.entries()) {
      expect(message).toBe(
        `Job failed: queue=${QUEUE} name=broken id=${job.id} attemptsMade=${index + 1}`,
      );
      expect(stack).toContain("no connection");
    }
    expect(JSON.stringify(logError.mock.calls)).not.toContain("secret-in-data");
  });

  it("logs an error of the worker", () => {
    app.get(TestProcessor).worker.emit("error", new Error("connection lost"));

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      `Worker error: queue=${QUEUE} error=connection lost`,
      expect.stringContaining("connection lost"),
    );
  });

  // The last test, because it closes the application.
  it("finishes the running job before it closes and starts no other", async () => {
    let finish = (): void => undefined;
    work.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const running = await queue.add("running", {});
    await vi.waitFor(() => expect(work).toHaveBeenCalledOnce());
    const waiting = await queue.add("waiting", {});

    let closed = false;
    const closing = app.close().then(() => (closed = true));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(closed).toBe(false);

    finish();
    await closing;

    expect(work).toHaveBeenCalledOnce();
    expect(await inspector.getJobState(running.id!)).toBe("completed");
    expect(await inspector.getJobState(waiting.id!)).toBe("waiting");
  });
});
