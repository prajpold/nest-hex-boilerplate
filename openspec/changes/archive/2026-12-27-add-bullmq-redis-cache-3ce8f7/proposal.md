# Proposal

## Why

The boilerplate has no ready way to run work outside a request or to cache data, so every new project must build both. This change adds background jobs based on BullMQ and a cache, both on one shared Redis server, following the hexagonal structure of the project.

## What Changes

- Add @nestjs/bullmq ^11.0.5, bullmq ^6 and ioredis ^6 to dependencies in package.json with npm install, so package-lock.json is updated too. Do not install version 12 of @nestjs/bullmq.
- Add REDIS_HOST (required, not empty), REDIS_PORT (integer from 1 to 65535, default 6379) and REDIS_PASSWORD (default empty) to the env schema. Add the namespaced config redis with host, port and password, where an empty password becomes undefined, and load it in AppModule. Add the variables to .env.example and to the required values in env.validation.spec.ts.
- Add a redis service to docker-compose.yml: image redis:8-alpine, append-only file, maxmemory-policy noeviction, requirepass from REDIS_PASSWORD, the port ${REDIS_PORT:-6379}, a volume and a redis-cli ping health check. Give app REDIS_HOST=redis, REDIS_PORT=6379 and REDIS_PASSWORD, and make it wait for a healthy redis. In ci.yml add a redis service with a health check and REDIS_HOST and REDIS_PORT to the job env. migrations-check.yml needs no Redis.
- Add the port Cache with the token CACHE and the methods get(key), set(key, value, ttlSeconds) and delete(key). Implement RedisCache on an own ioredis client with the key prefix cache:, enableOfflineQueue false, maxRetriesPerRequest 1 and commandTimeout 1000. It catches and logs errors as in the decisions, handles the error event of the client and disconnects in onApplicationShutdown. Build host, port and password in buildRedisOptions, shared with the queues. Provide CACHE in a global CacheModule and import it in AppModule.
- Add QueueModule, which calls BullModule.forRootAsync with buildRedisOptions and the default job options from the decisions, and import it in AppModule. Add the abstract class JobProcessor, which extends WorkerHost. It logs the failed event with queue, job name, job id, attempts made and the error, but without the job data, logs the error event of the worker, and awaits worker.close() in onModuleDestroy.
- In .oxlintrc.json add @nestjs/bullmq, bullmq and ioredis to the forbidden imports of the domain and the application layer, and mention queues and Redis in the message of the application rule.
- Update README.md: tech stack, project structure, setup command with redis, REDIS_ variables, Docker and CI, the noeviction requirement and that the e2e tests need Redis. Add the reasons for the shared Redis, the fail-open cache and workers in the API process to docs/architecture.md.
- Add short code examples to docs/how-to-add-module.md. Cache: inject CACHE in a query handler, read, fill with a TTL and delete after a change. Job: own port, adapter with @InjectQueue that logs the error event of the queue, BullModule.registerQueue in the module, and a processor that extends JobProcessor and runs a command. Tell readers to add jobs after the transaction commits, make jobs safe to repeat, put no secrets in job data, and expect adding a job to wait when Redis is down.

## Capabilities

### New Capabilities

- `background-jobs`: Lets the application run work outside of a request, with automatic retries and visible failures.
- `caching`: Lets the application keep data for a limited time in a cache that all its instances share.

## Impact

- BREAKING configuration: the application requires REDIS_HOST and does not start without it. Existing copies must set it in every environment. REDIS_PORT and REDIS_PASSWORD are optional.
- New infrastructure: a Redis server of version 6.2 or newer with maxmemory-policy noeviction and persistence. Compose and CI get it, deployed copies must provide it.
- New runtime dependencies: @nestjs/bullmq, bullmq and ioredis.
- The HTTP API and the PostgreSQL schema do not change, and no migration is needed.

## Out of Scope

- Jobs or caching in the existing users, auth and permissions modules, and an example endpoint.
- Automatic caching of HTTP responses with an interceptor.
- A separate worker process or container.
- A dashboard for queues such as Bull Board, metrics and alerts.
- Moving the rate limit counters from memory to Redis.
- A transactional outbox. A job added after the commit can be lost when the process stops between the two.
- Redis Cluster, Sentinel, TLS and separate Redis servers for the cache and the queues.
