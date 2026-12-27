# Architecture Decisions

This document explains the _why_ behind the major structural choices in this boilerplate. Treat it as a living record, not a spec — update it when a decision changes.

## Hexagonal architecture (ports & adapters)

**Why:** decouples business logic from frameworks and infrastructure (HTTP, ORM, external APIs), so any of those can be swapped or tested in isolation. A domain aggregate should be understandable — and testable — without NestJS, TypeORM, or a database running.

**Dependency rule:** `infrastructure → application → domain`, never the reverse. Ports (interfaces) of the domain, such as repositories, are defined in `domain/ports/`. Outbound ports that only use cases need, such as `PasswordHasherPort` or `TokenGeneratorPort`, are defined in `application/ports/`. Adapters (implementations) live in `infrastructure/` and are bound to their port via a `Symbol` DI token in each module's `*.module.ts`. oxlint checks these rules: `.oxlintrc.json` rejects imports from an outer layer and framework imports that a layer must not have.

## CQRS, and why it doesn't imply anemic models

CQRS (`@nestjs/cqrs`) separates the write path (Commands) from the read path (Queries). It says nothing about whether the domain model itself should be "smart" or "dumb" — that's an independent, separate decision (Domain-Driven Design), which this project makes explicitly: **domain models are rich**, not anemic.

Concretely: `User.deactivate()` enforces its own invariants inside the aggregate, rather than a command handler mutating a plain `isActive` field directly. Handlers stay thin — fetch/create the aggregate, call a method on it, persist it — because the actual business rule lives in one place (the aggregate), not scattered across every handler that happens to touch that field.

The trade-off is more ceremony (private fields, factory methods instead of `new`, getters) in exchange for enforced invariants. For a boilerplate meant to demonstrate the pattern clearly, that trade-off favors correctness and discoverability over minimal line count.

## CommonJS over ESM

ESM was tried first and reverted. In practice, with this exact stack (NestJS + TypeORM CLI + a test runner), ESM introduced friction disproportionate to its benefit: explicit `.js` extensions in relative imports, a webpack/bundler default-export unwrapping bug specific to `nest-cli`'s config loader, and CJS/ESM bundle-format mismatches with `"type": "module"`. CommonJS + the SWC builder, which also rewrites the path aliases, is the pragmatic, low-friction choice today. `module` and `moduleResolution` are both `nodenext`, for their stricter, more accurate type-checking. The runtime format is still CommonJS, because `package.json` does not set `"type": "module"`.

## No bundler for the app build

A bundler (webpack/Rspack) was considered specifically to avoid writing `.js` extensions in ESM imports. Once the ESM decision was reverted, the bundler's main justification went with it — plain Node module resolution handles CommonJS imports without any extension requirements. The one remaining gap, path aliases, is closed by SWC itself: the Nest CLI passes the `paths` of `tsconfig.json` to it, and `.swcrc` sets the `baseUrl`. No bundler or separate alias tool is needed.

## Domain exceptions + a global exception filter, not `Result<T, E>`

A functional-style `Result<T, E>` return type was considered for domain/application error handling, then dropped in favor of throwing typed exceptions caught by a global filter. NestJS's own idioms (`ValidationPipe`, `HttpException`, exception filters) are all throw/catch-based — mixing in a parallel `Result`-based error-handling system for only _some_ errors would mean two error-handling mechanisms coexisting in the same codebase, with no clear rule for which one applies where. Consistency with the framework's own paradigm won out over the type-safety benefits `Result` provides in purely functional codebases.

## Single UUIDv7 identifier per aggregate

A dual-ID pattern (internal auto-increment `bigint` PK for fast joins + a separate opaque public ID for external exposure) was considered for its indexing/join performance benefits, and its ability to hide sequential IDs from enumeration. It was dropped in favor of a single UUIDv7 per aggregate: UUIDv7 is time-ordered, giving most of the index-locality benefit of a sequential integer, while remaining a single, unguessable identifier the domain can generate itself at creation time (rather than waiting for the database to assign an ID on insert, which would leave a newly-created aggregate without an identity — awkward for immediately emitting domain events with a real ID).

## RBAC as a separate module from `users`, kept unidirectional

Roles and permissions were initially modeled inside the `users` module, then extracted into a standalone `permissions` module. The dependency between them is intentionally **unidirectional**: `users` depends on `permissions` (a `User` has roles; `RegisterUserHandler` assigns a default role via a port), but `permissions` never imports anything from `users`.

This required care around TypeORM's `@ManyToMany` relations, which are bidirectional by default (`User.roles` and `Role.users`) — the inverse side (`Role.users`) was dropped, since nothing in the codebase actually needs to navigate `role → users`, and keeping it would have created a circular import between the two modules' ORM entities. Where `permissions` needs to query user-role assignments (e.g. `TypeOrmPermissionChecker`, `TypeOrmRoleAssigner`), it queries the join table directly via `createQueryBuilder` instead of importing `UserOrmEntity`.

Ports that cross this module boundary (e.g. `RoleAssignerPort.assignDefaultRole(userId: string)`) intentionally accept primitives (`string`), not Value Objects from the other module's domain — passing a `UserId` VO across the boundary would reintroduce the same circular dependency at the type level.

## Guards and decorators live in the module that owns their mechanism

`JwtAuthGuard`, `PermissionsGuard` and `@RequirePermissions()` know about a specific mechanism (JWT verification, RBAC) — that makes them the property of `auth/` and `permissions/` respectively, not `shared/`. `@Public()` and `@CurrentUser()` know nothing about JWT: the first only marks a route and the second only reads `{ userId }` from the request. They live in `shared/infrastructure/http/decorators/`, so that `users/` and the probes in `shared/` can use them without depending on `auth/`. The rule: **`shared/` must never depend on a specific module.** If a piece of code imports anything from `@modules/*`, it doesn't belong in `shared/`, no matter how "infrastructural" it looks.

## Response envelope: `{ data }` / `{ data, meta }`, errors as `{ error }`

There is no ratified RFC for success response shapes (unlike errors, where RFC 9457 is a real IETF standard). The closest formal alternatives — JSON:API, HAL — are either heavier than needed for this project or still an unratified Internet Draft. This boilerplate uses a minimal, symmetric envelope: `{ data }` for a single resource, `{ data, meta }` with `page`, `limit`, `totalItems` and `totalPages` for paginated lists, and `{ error }` for failures — so a client only ever branches on one top-level key, never on response shape. This deliberately departs from strict RFC 9457 compliance (which expects a flat top-level object, not one nested under `error`) in favor of that symmetry.

A global interceptor adds `data` and `meta`, so controllers return plain values and a new endpoint cannot forget the envelope. It recognizes a paginated list by the `PaginatedResult` class, not by field names, so a resource that has its own `data` field is still wrapped. The global exception filter adds `error` and sends it as `application/json`, because `application/problem+json` requires the flat object. Responses with status 204, streamed files and the Swagger pages have no envelope.

## One Redis server for the cache and the queues

The cache and BullMQ share one Redis database and are separated by the key prefixes `cache:` and `bull:`. One server is the simplest setup to run, and a project that outgrows it can split them later, because both take their connection from `buildRedisOptions`.

The price is that the settings must suit the stricter user. BullMQ breaks when Redis evicts its keys, so the server runs with `maxmemory-policy noeviction`. A full Redis then rejects writes instead of dropping old cache entries. This is why `Cache.set` requires a lifetime and finished jobs are removed by default.

Use cases depend on neither library. The cache is a small port with a Redis adapter instead of `@nestjs/cache-manager`, so the project keeps one Redis client library. There is no generic queue port: a module defines its own outbound port, named after the use case, and its adapter adds the BullMQ job. oxlint rejects imports of `bullmq`, `@nestjs/bullmq` and `ioredis` in `domain/` and `application/`.

## The cache fails open

When Redis is down or does not answer within 1 second, `get` returns `undefined`, `set` and `delete` do nothing, and a warning is logged. A cache only makes requests faster, so its outage must not break them. For the same reason `/readyz` does not check Redis.

The trade-off is that a failed `delete` leaves the old value until its lifetime ends. Choose lifetimes that make this acceptable, and do not cache data that must change at once, such as permissions.

## Workers run in the API process

Every instance of the API also runs the workers. This needs no second entry point, container or deployment, which fits a boilerplate. The trade-off is that a CPU-heavy job blocks the event loop and slows down the requests of its instance. Move such jobs to a separate process.

BullMQ does not log failed jobs, and `@nestjs/bullmq` closes the workers in the same shutdown phase as the database connection, so a running job could lose its database. The base class `JobProcessor` solves both: it logs every failed attempt and worker error, and waits for the running jobs in `onModuleDestroy`, which runs earlier. Nest calls this hook module by module, so the first processor closes the workers of all modules through `WorkerShutdown`. No worker then starts a new job while another one finishes.
