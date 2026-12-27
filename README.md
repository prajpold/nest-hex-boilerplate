# nest-hex-boilerplate

A batteries-included NestJS template — hexagonal architecture, CQRS, TypeORM, JWT auth, RBAC, background jobs, caching, Docker, CI/CD.

Meant to be used as a GitHub template repository — a starting point for new backend projects, not a finished product in itself.

## Table of Contents

- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [API Overview](#api-overview)
- [Working with the Database](#working-with-the-database)
- [Adding a New Module](#adding-a-new-module)
- [Docker](#docker)
- [CI/CD](#cicd)
- [Further Reading](#further-reading)

## Architecture

This project follows **hexagonal architecture** (ports & adapters) combined with **CQRS**. Each feature module is a self-contained bounded context split into three layers:

- **`domain/`** — pure business logic. Aggregates, value objects, domain events, domain exceptions, and repository _interfaces_ (ports). Zero dependencies on NestJS, TypeORM, or any framework, aside from `AggregateRoot` from `@nestjs/cqrs`.
- **`application/`** — use cases, expressed as CQRS commands, queries, and their handlers. Orchestrates the domain through the ports it depends on. Outbound ports that only use cases need, such as the password hasher, live in `application/ports/`. It uses Nest's CQRS decorators and dependency injection, but does not depend on HTTP or persistence adapters.
- **`infrastructure/`** — adapters. HTTP controllers, TypeORM repositories (implementing the ports from `domain/`), security adapters (JWT, bcrypt), and guards. This layer contains transport and persistence concerns.

**Dependency rule:** `infrastructure → application → domain`, never the other way around.

Domain models are **rich, not anemic** — business rules live inside aggregates (e.g. `User.deactivate()` enforces its own invariants), not scattered across command handlers. Handlers stay thin: fetch/create the aggregate, call a method on it, persist it.

Error handling follows a conventional OOP/NestJS style: domain logic throws typed exceptions (subclasses of `DomainError`), and a global exception filter maps them — along with NestJS's own exceptions — to a consistent JSON error shape. See [API Overview](#api-overview).

Within `domain/`, each module is organized by type:

```
domain/
  models/          # aggregates / domain entities
  value-objects/
  events/
  errors/
  ports/           # repository interfaces
```

See `src/modules/users/` for the fullest reference implementation of this pattern.

## Tech Stack

| Concern                 | Choice                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| Framework               | NestJS (CommonJS, SWC builder)                                                              |
| Language                | TypeScript (strict mode, `moduleResolution: nodenext`)                                      |
| CQRS                    | `@nestjs/cqrs`                                                                              |
| Database                | PostgreSQL                                                                                  |
| ORM                     | TypeORM (Data Mapper pattern — no Active Record)                                            |
| Background jobs         | BullMQ (`@nestjs/bullmq`) on Redis, with workers in the API process                         |
| Cache                   | Redis (`ioredis`) behind an own `Cache` port                                                |
| Auth                    | JWT access tokens (`@nestjs/jwt`, `@nestjs/passport`), opaque refresh tokens hashed at rest |
| Authorization           | Custom RBAC (`permissions` module): roles <-> permissions, `resource:action` convention     |
| Env config & validation | `@nestjs/config` + Zod                                                                      |
| Path aliases            | TypeScript aliases: `@modules/*`, `@shared/*`, `~/*`                                        |
| API docs                | Swagger (`@nestjs/swagger`), disabled in production                                         |
| Linting                 | oxlint + `oxlint-tsgolint` (type-aware rules)                                               |
| Formatting              | Prettier + `@trivago/prettier-plugin-sort-imports`                                          |
| Testing                 | Vitest (unit + e2e, separate configs)                                                       |
| Fake data               | `@faker-js/faker`                                                                           |
| Logging                 | `nestjs-pino`: JSON logs with a request id                                                  |
| Containers              | Docker (multi-stage) + Docker Compose (app, Postgres, Redis, Adminer)                       |
| CI                      | GitHub Actions (lint, migrations, tests, build, Docker build, migration diff check)         |
| Git hooks               | Husky + lint-staged + commitlint (Conventional Commits)                                     |

## Project Structure

```
src/
├── main.ts
├── app.module.ts
│
├── shared/                          # cross-cutting code, must never depend on a specific module
│   ├── domain/                      # entity, value-object, event and error base classes
│   ├── application/ports/           # ports shared by the use cases of all modules (TransactionRunner, Cache)
│   ├── kernel/                      # API-response types and pagination helpers
│   ├── config/                      # namespaced env configs (app, database, redis, auth, http) + Zod schema
│   └── infrastructure/
│       ├── database/
│       │   ├── data-source.ts       # DataSource for TypeORM CLI (migrations)
│       │   ├── typeorm.config.ts    # DataSource factory for the running app
│       │   ├── base.orm-entity.ts   # shared id/createdAt/updatedAt columns
│       │   ├── migrations/
│       │   └── seeds/               # Seeder interface, Factory base class, glob-based runner
│       ├── redis/                   # Redis connection options shared by the cache and the queues
│       ├── cache/                   # Redis adapter of the Cache port
│       ├── queue/                   # BullMQ setup, default job options and the JobProcessor base class
│       ├── http/                    # configureApp, response envelope, error filter, shared decorators
│       ├── logging/                 # JSON logger and request id (nestjs-pino)
│       └── health/                  # /livez and /readyz probes (@nestjs/terminus)
│
└── modules/
    ├── users/          # user aggregate, registration, profile queries — the reference module
    ├── auth/            # login, token refresh, logout, JWT issuance/verification, JwtAuthGuard
    └── permissions/     # RBAC: roles, permissions, PermissionsGuard, @RequirePermissions
```

Guards and decorators live inside the module that owns their mechanism (`auth/`, `permissions/`), since `shared/` must never depend on a specific module. `@Public()` and `@CurrentUser()` know nothing about JWT, so they live in `shared/infrastructure/http/decorators/`, where every module can use them. oxlint enforces these boundaries.

## Getting Started

### Prerequisites

- Node.js 24+ (the exact version is in `.node-version`)
- Docker & Docker Compose

### Setup

```bash
git clone git@github.com:<you>/nest-hex-boilerplate.git
cd nest-hex-boilerplate
npm install

cp .env.example .env
# adjust values in .env if needed — JWT_SECRET must be at least 32 characters

docker-compose up -d postgres redis adminer   # start just the DB and Redis for local dev
npm run migration:run
npm run seed:run

npm run start:dev
```

The API is available at `http://localhost:3000`. All routes except the two probes are under the prefix from `API_PREFIX`, by default `api`. For example, log in with `POST http://localhost:3000/api/auth/login`. Swagger docs (non-production only) are at `http://localhost:3000/api/docs`. Adminer at `http://localhost:8080` — use `postgres` (the Compose service name, not `localhost`) as the server host.

To run the full stack (including the app) in Docker instead: `docker-compose up --build`.

## Available Scripts

| Script                                 | Description                                                      |
| -------------------------------------- | ---------------------------------------------------------------- |
| `npm run start:dev`                    | Start the app in watch mode                                      |
| `npm run build`                        | Compile with SWC (including a TypeScript type check)             |
| `npm run start`                        | Start the app through the Nest CLI                               |
| `npm run start:prod`                   | Run the compiled build (`node dist/main`)                        |
| `npm run lint`                         | Run oxlint (type-aware rules included)                           |
| `npm run typecheck`                    | Type-check the whole project without emitting files              |
| `npm run test`                         | Run unit tests (Vitest)                                          |
| `npm run test:e2e`                     | Run e2e tests (Vitest, separate config, real DB and Redis)       |
| `npm run migration:generate -- <path>` | Generate a migration from entity changes                         |
| `npm run migration:check`              | Fail when entity changes have no migration (needs a migrated DB) |
| `npm run migration:run`                | Apply pending migrations                                         |
| `npm run migration:revert`             | Roll back the last migration                                     |
| `npm run migration:show`               | List applied/pending migrations                                  |
| `npm run seed:run`                     | Discover and run all `*.seeder.ts` files under `src/modules/**`  |

## API Overview

The paths below use the default `API_PREFIX`.

**Auth**

- `POST /api/auth/login` — public. Returns `accessToken`, a JWT, and `refreshToken`, an opaque random string. Wrong credentials and an inactive user get the same 401.
- `POST /api/auth/refresh` — public. Takes `{ "refreshToken" }` and returns a new pair of tokens. Every refresh token works only once: the used one is revoked. A used, expired or unknown token and the token of an inactive user get 401.
- `POST /api/auth/logout` — public. Takes `{ "refreshToken" }`, revokes it and returns 204 without a body, also when the token was not valid. The access token stays valid until it expires.

`JWT_ACCESS_EXPIRES_IN` and `JWT_REFRESH_EXPIRES_IN` set the lifetimes, for example `15m` or `7d`. The app does not start with an invalid or non-positive lifetime.

> **Change `JWT_SECRET` in deployed copies.** Earlier versions of this template issued refresh tokens as JWTs that also passed as access tokens. They keep working until they expire, unless you change `JWT_SECRET`. The change also invalidates all current access tokens, so users have to log in again.

**Users**

- `POST /api/users` — public. Registers a user and returns its `id` as a string; automatically assigned the default role `user`, which has no permissions.
- `GET /api/users/me` — requires a valid access token, but no permission. Returns `id`, `email` and `isActive` of the own account.
- `GET /api/users/:id` — requires `users:read` permission. The id must be a UUID v7, otherwise the response is 400.
- `GET /api/users?page=&limit=` — requires `users:read` permission. Paginated: `page` starts at 1 (default 1) and `limit` is from 1 to 100 (default 20). Other values return 400.

**Roles**

| Role     | Permissions                                                  |
| -------- | ------------------------------------------------------------ |
| `user`   | none, the default role of every newly registered user        |
| `viewer` | `users:read`                                                 |
| `admin`  | `users:read`, `users:create`, `users:update`, `users:delete` |

Registration needs the role `user`, so run `npm run seed:run` again on databases created before this role existed. Registration does not give access to the data of other users. There is no endpoint for granting roles, so grant `viewer` or `admin` in the database:

```sql
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r
WHERE u.email = 'user@example.com' AND r.name = 'viewer';
```

**Probes**

Both are public and stay at the root, outside `API_PREFIX`.

- `GET /livez` — tells whether the process runs. It checks no dependencies. Use it as the liveness probe, where a failure restarts the instance: a database outage must not restart healthy instances.
- `GET /readyz` — tells whether the instance can handle requests. It checks the database and returns 503 when the database is not available. It does not check Redis, because no endpoint needs it. Add the check when your endpoints depend on a queue. Use it as the readiness probe, where a failure only stops the traffic. The Docker and Compose health checks use it too.

**Other**

- `GET /api` — requires a valid JWT; returns `Hello World!`.

**Response shapes**

Every JSON response uses one envelope:

| Result         | Body                                                                         |
| -------------- | ---------------------------------------------------------------------------- |
| One value      | `{ "data": ... }`                                                            |
| Paginated list | `{ "data": [...], "meta": { "page", "limit", "totalItems", "totalPages" } }` |
| Failure        | `{ "error": { "type", "title", "status", "detail", "instance" } }`           |

Controllers return plain values. A global interceptor adds `data` and `meta`, and the global exception filter adds `error`. The probes use the envelope too. Three kinds of responses have no envelope: responses with status 204, which have no body, streamed files (`StreamableFile`), and the Swagger pages.

Errors have the content type `application/json`. They use the fields of RFC 9457, but not its flat `application/problem+json` format:

```json
{
  "error": {
    "type": "about:blank",
    "title": "UserAlreadyExistsError",
    "status": 409,
    "detail": "User with email \"user@example.com\" already exists",
    "instance": "/api/users"
  }
}
```

The `kind` of a `DomainError` decides the status: `validation` (the default) 400, `unauthorized` 401, `not_found` 404 and `conflict` 409. An unexpected error returns 500 without internal details.

**Logging**

The app writes one JSON object per line to the standard output, in every environment. `LOG_LEVEL` sets the lowest level: `fatal`, `error`, `warn`, `info` (default), `debug`, `trace` or `silent`.

Every request has an id, which is returned in the header `X-Request-Id` and written as `req.id` to all log entries of the request. A client can send its own `X-Request-Id` with 1 to 128 letters, digits, dots, underscores or hyphens. Any other value is replaced by a new UUID.

Request logs contain no bodies, no authorization headers and no cookies. Successful requests to the probes are not logged. With `NODE_ENV=development` the SQL queries are logged too, without their parameters.

**Request protection**

| Variable               | Default | Meaning                                                                                                              |
| ---------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `CORS_ORIGINS`         | empty   | Comma-separated origins that browsers may call the API from, without a trailing slash. Empty allows no other origin. |
| `THROTTLE_TTL_SECONDS` | `60`    | Time window of the general rate limit.                                                                               |
| `THROTTLE_LIMIT`       | `100`   | Requests that one client address may send in the window, counted for all routes together.                            |
| `TRUST_PROXY_HOPS`     | `0`     | Number of reverse proxies in front of the app.                                                                       |

Requests over the limit get 429. Login, token refresh and registration also have a fixed limit of 10 requests per 60 seconds each. The probes are not limited. The counters are kept in memory, so with several instances each one counts separately.

Set `TRUST_PROXY_HOPS` to the exact number of your proxies. With a too small number all clients share the address of the proxy and its limit. With a too large number a client can fake its address in `X-Forwarded-For` and avoid the limit.

`helmet` adds security headers to every response.

**Redis**

The cache and the background jobs share one Redis server.

| Variable         | Default  | Meaning                                                              |
| ---------------- | -------- | -------------------------------------------------------------------- |
| `REDIS_HOST`     | required | Host of the server. The app does not start without this variable.    |
| `REDIS_PORT`     | `6379`   | Port of the server.                                                  |
| `REDIS_PASSWORD` | empty    | Password of the server. Empty means that the server has no password. |

The server must have version 6.2 or newer and run with `maxmemory-policy noeviction`, because BullMQ breaks when Redis evicts its keys. Turn on persistence too, otherwise a restart of Redis loses the waiting jobs. Compose sets both.

The app starts and handles requests also when Redis is not available: the cache then behaves like an empty one and logs warnings. Only adding a job waits until Redis is back, and fails when the outage lasts for several minutes.

By default a job gets 3 attempts with a growing delay. Completed jobs are kept for 24 hours and at most 1000 of them, failed ones for 7 days. Every failed attempt is logged without the job data. During a normal shutdown the app finishes the running jobs first, so give it enough time before you kill it.

See `docs/how-to-add-module.md` for examples of a cached query and a job.

## Working with the Database

- The e2e tests need PostgreSQL and Redis. In Redis they remove only their own keys.
- The e2e tests delete all users and refresh tokens of the configured database. Run them on a separate, migrated database, for example with `DB_NAME=nest_hex_boilerplate_test`.
- **Never** use `synchronize: true`. All schema changes go through migrations.
- TypeORM discovers entities and migrations through glob patterns configured in `data-source.ts` and `typeorm.config.ts`.
- Generate a migration after changing an entity:
  ```bash
  npm run migration:generate -- src/shared/infrastructure/database/migrations/DescriptiveName
  npm run migration:run
  ```
- Seeders are auto-discovered by filename pattern (`*.seeder.ts`) anywhere under `src/modules/**` and run in the order of their file names, so the `NN-` prefix controls the order across modules. The path only decides between equal file names. The current seeders are `01-roles-permissions.seeder.ts` and `02-users.seeder.ts`. Seeding is repeatable: roles and permissions are restored to their defined state, and users are added only to an empty table.
- Use the `Factory<T>` base class (`shared/infrastructure/database/seeds/factory.base.ts`) with `@faker-js/faker` for realistic fake data.

## Adding a New Module

1. Copy `src/modules/users/` as a starting point — it's the fullest example of the pattern (domain aggregate, VOs, commands, queries, TypeORM adapter, controller, factory/seeder).
2. Work outward from the domain: aggregate → ports → commands/queries → infrastructure adapters.
3. Naming convention: module/controller/seeder in **plural** (`OrdersModule`, `OrdersController`, `OrdersSeeder`); aggregate/repository port/factory in **singular** (`Order`, `OrderRepository`, `OrderFactory`).
4. Register the module's providers (repository implementations bound to their port tokens via `Symbol`) in its `*.module.ts`.
5. If your module needs to depend on another module (e.g. reading roles/permissions), keep the dependency **unidirectional** — query through the owning module's exported port/repository rather than importing its ORM entities directly, to avoid circular module dependencies. See `permissions`'s `TypeOrmPermissionChecker` for an example of querying a join table directly instead of importing a foreign entity.
6. Add a `NN-<name>.seeder.ts` file if it needs seed data — it's picked up automatically.

**Extending auth:** to add another auth strategy (OAuth, API keys, magic links) alongside JWT, implement a new adapter for `TokenGeneratorPort` (or a new Passport strategy) and register it in `AuthModule` — handlers and guards don't need to change.

## Docker

- `Dockerfile` — multi-stage production build (deps → build → prod-deps → runtime), non-root user, healthcheck against `/readyz`.
- `docker-compose.yml` — `app`, `postgres`, `redis`, `adminer`. The app connects to `postgres` and `redis` (the service names) when running in Compose, not `localhost`.
- Redis in Compose keeps its data in a volume with an append-only file, so jobs survive a restart. It uses `REDIS_PASSWORD` from `.env` as its password, or none when it is empty. Its port is open only on the loopback address of your machine.
- Migrations are **not** run automatically on container start — run them explicitly (`npm run migration:run` from the host, targeting the exposed Postgres port) before or after bringing the stack up.

## CI/CD

GitHub Actions (`.github/workflows/`):

- `ci.yml` — lint, type check, migrations, unit + e2e tests (against real Postgres and Redis service containers), build, and a Docker build verification.
- `migrations-check.yml` — fails the build if entity changes exist without a corresponding migration.

## Further Reading

- `docs/architecture.md` — the reasoning behind the major architectural decisions in this repo.
- `docs/how-to-add-module.md` — step-by-step checklist for adding a new bounded context.
