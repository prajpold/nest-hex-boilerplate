# Design

## Decisions

- Use @nestjs/bullmq ^11.0.5, bullmq ^6 and ioredis ^6. Version 11 of the integration matches the installed NestJS 11, is CommonJS like this project and accepts bullmq 6; version 12 is ESM only. BullMQ 6 no longer installs ioredis itself, so it must be a direct dependency.
- The cache is a small own port with a Redis adapter on ioredis, not @nestjs/cache-manager. The use cases then depend only on a port, as with TransactionRunner, and the project keeps one Redis client library instead of adding cache-manager, keyv and @keyv/redis.
- The Cache port has get, set and delete. A TTL in seconds is required in set, so no entry lives forever and stale data has a limit. Values are stored as JSON, so a Date comes back as a string. get returns undefined for a missing key, which keeps a cached null distinguishable.
- The cache fails open: on a Redis error or after a command timeout of 1 second, get returns undefined, set and delete do nothing, and a warning is logged. A cache outage must not break requests. The cost is that a failed delete can leave an old value until its TTL ends.
- There is no generic queue port. A module defines its own outbound port in application/ports, and an adapter in infrastructure adds the job to a BullMQ queue. This is the existing rule for outbound ports and keeps the names of the use case instead of BullMQ options in the application layer.
- Workers run in the same process as the API. This is the simplest setup for a boilerplate and needs no second entry point or container. CPU-heavy jobs would slow down requests, which the documentation will say.
- Default job options: 3 attempts with exponential backoff from 1 second, completed jobs kept for 24 hours and at most 1000, failed jobs kept for 7 days. BullMQ by default does not retry and keeps finished jobs forever, which would fill Redis. A queue or a job can override the values.
- A base class JobProcessor extends WorkerHost, logs failed jobs and worker errors, and closes the worker in onModuleDestroy. BullMQ does not log failed jobs, and @nestjs/bullmq 11 closes workers in the same phase as the database connection, so a running job could lose its database during shutdown.
- The cache and the queues share one Redis database and are separated by the key prefixes cache: and bull:. Redis runs with maxmemory-policy noeviction, because BullMQ breaks when Redis evicts its keys, and in Compose with an append-only file, so jobs survive a restart of Redis.
- When Redis is down, adding a job waits for the connection instead of failing at once. BullMQ needs the ioredis offline queue for workers, and the NestJS integration passes the connection of the queue to its worker. The documentation will warn about this for jobs added in a request.
- Configuration uses REDIS_HOST (required), REDIS_PORT (6379) and REDIS_PASSWORD (empty), like the DB_ variables. A required host makes a missing configuration visible at the start instead of as connection errors later.
- Extra step: oxlint rejects imports of bullmq, @nestjs/bullmq and ioredis in the domain and application layers. The project already enforces the same boundary for TypeORM, and without the rule the new libraries would be the only ones that can bypass the ports.

## Open Questions

- Should an existing feature already use a job or the cache, for example a job after registration or cached user permissions? Assumption: No. The change delivers the infrastructure, tests against a real Redis and instructions for modules. Existing endpoints behave as before. Cached permissions in particular would delay the effect of a revoked role.
- Should GET /readyz also check Redis and return 503 when Redis is not available? Assumption: No. No existing endpoint needs Redis and the cache tolerates an outage, so a failing check would take all instances out of traffic without a need. The health-checks requirement stays unchanged. A project whose endpoints depend on the queue can add the check.
