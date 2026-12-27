# How to Add a New Module

Checklist for adding a new bounded context to this boilerplate. Use `src/modules/users/` as your reference — it's the fullest example of every layer described below.

## 0. Naming

- Module folder, `*Module`, `*Controller`, `*Seeder` → **plural** (`orders`, `OrdersModule`, `OrdersController`, `OrdersSeeder`)
- Aggregate, repository port, `*Factory` → **singular** (`Order`, `OrderRepository`, `OrderFactory`)

## 1. Domain (`domain/`)

- [ ] `models/<name>.aggregate.ts` — extend `AggregateRoot` (`@nestjs/cqrs`). Private constructor, static `create()`/`register()` factory (generates its own UUIDv7 id, emits a domain event), static `reconstitute()` factory (used by the mapper, no event emission).
- [ ] `value-objects/*.vo.ts` — extend `ValueObject<T>` (`@shared/domain/value-object.base`). Private constructor + static `create()` that validates and throws on failure.
- [ ] `errors/<error-name>.error.ts`, one file per error — extend `DomainError` (`@shared/domain/domain-error.base`) for anything that represents a broken business rule or a missing resource. Set its `kind` when the default `validation` (400) does not fit: `unauthorized` (401), `not_found` (404) or `conflict` (409). Handlers throw these errors and never NestJS's HTTP exceptions, for example `UserNotFoundError` instead of `NotFoundException`.
- [ ] `events/*.event.ts` — extend `DomainEvent` (`@shared/domain/domain-event.base`), which sets `occurredAt`. No framework dependency.
- [ ] `ports/<name>.repository.ts` — interface only. Methods should accept/return primitives or domain types from _this_ module — never a Value Object from another module (that would create a circular dependency between modules).

## 2. Application (`application/`)

- [ ] `commands/<use-case>/` — `*.command.ts` (plain data) + `*.handler.ts` (`@CommandHandler`, injects ports via their `Symbol` token, orchestrates: validate/fetch → call a method on the aggregate → persist → `.commit()` for events). Keep handlers thin — logic belongs in the aggregate.
- [ ] When a use case changes more than one thing, inject `TransactionRunner` through `TRANSACTION_RUNNER` (`@shared/application/ports/transaction-runner.port`) and put the writes into `transactionRunner.run(async () => { ... })`. It commits when the function resolves and rolls back when it throws. A nested call joins the outer transaction, so do not catch a database error inside: PostgreSQL has already aborted the whole transaction. Call `.commit()` on the aggregate after `run()`, so events are published only for stored changes. See `RegisterUserHandler`.
- [ ] `queries/<use-case>/` — `*.query.ts` + `*.handler.ts` (`@QueryHandler`). Returns a DTO (`application/dto/`), never the raw aggregate.
- [ ] `ports/` — any _outbound_ ports needed only by this module's use cases (e.g. a hasher, a notifier) that don't belong in `domain/` because they're pure infrastructure concerns, not part of the domain's contract.
- [ ] For paginated queries, return a `PaginatedResult<T>` via `buildPaginatedResult()` from `@shared/kernel/pagination`. The controller reads `page` and `limit` with `PaginationQueryDto` from `@shared/infrastructure/http/dto/pagination.query.dto`, which validates them.

## 3. Infrastructure (`infrastructure/`)

- [ ] `persistence/typeorm/<name>.orm-entity.ts` — extends `BaseOrmEntity` (`@shared/infrastructure/database/base.orm-entity`), which gives you `id` (UUID), `createdAt`, `updatedAt`.
- [ ] `persistence/typeorm/<name>.mapper.ts` — static `toDomain()` / `toOrm()`.
- [ ] `persistence/typeorm/<name>.orm-repository.ts` — implements the domain port. Inject `TypeOrmTransactionRunner` (`@shared/infrastructure/database/typeorm-transaction-runner.adapter`) and take the repository from its `manager` on every call, for example in a getter. A repository from `@InjectRepository()` would write outside the transaction. Turn a unique violation into a domain error with the kind `conflict`, see `UserTypeOrmRepository`.
- [ ] `persistence/seeds/<name>.factory.ts` — extends `Factory<T>` (`@shared/infrastructure/database/seeds/factory.base`), uses `@faker-js/faker` in `definition()`.
- [ ] `persistence/seeds/NN-<name>.seeder.ts` — implements `Seeder`. The `NN-` prefix controls execution order relative to other seeders; auto-discovered, no manual registration needed.
- [ ] `http/<name>.controller.ts` — injects `CommandBus`/`QueryBus`. Add `@Public()` for unauthenticated routes, `@RequirePermissions('resource:action')` for protected ones. Return plain values: a global interceptor turns them into `{ data }`, and a `PaginatedResult` into `{ data, meta }`. Only responses with status 204 and streamed files (`StreamableFile`) stay without the envelope. Document the responses with `@ApiDataResponse()`, `@ApiPaginatedResponse()` and `@ApiErrorResponse()` from `@shared/infrastructure/http/decorators/api-envelope.decorator`.
- [ ] `http/dto/*.request.dto.ts` — `class-validator` decorators + `@ApiProperty()` for Swagger.
- [ ] `http/dto/*.response.dto.ts` — documents the application DTO with `@ApiProperty()`, because the application layer must not import `@nestjs/swagger`.

## 4. Wiring (`<name>.module.ts` + `<name>.tokens.ts`)

- [ ] `<name>.tokens.ts` — a `Symbol('...')` per port.
- [ ] `<name>.module.ts` — `imports: [CqrsModule, TypeOrmModule.forFeature([...])]`, `providers` binding each `Symbol` token to its adapter (`useClass`), plus all command/query handlers.
- [ ] If this module needs another module's port (e.g. `permissions`'s `PermissionCheckerPort`), import that module and inject its exported token — don't import the other module's ORM entities directly. Keep the dependency unidirectional.
- [ ] Register the new module in `src/app.module.ts`. Its entities need no registration there: `data-source.ts` and `typeorm.config.ts` in `src/shared/infrastructure/database/` find every `*.orm-entity.ts` file under `src/modules/`.

## 5. Migration & seed

```bash
npm run migration:generate -- src/shared/infrastructure/database/migrations/CreateOrders
npm run migration:run
npm run seed:run
```

## 6. Tests

- [ ] `domain/models/<name>.aggregate.spec.ts` — plain unit tests, no `TestingModule`, no mocks needed beyond what the aggregate itself requires.
- [ ] `application/commands/.../*.handler.spec.ts` — mock ports as plain objects (`vi.fn()`), instantiate the handler directly with `new`. No Nest DI container needed.
- [ ] e2e tests in `test/`, run against the real (Compose) Postgres. Create the app with `createTestApp()` from `test/support/test-app.ts`. It deletes the users and refresh tokens of the configured database, so use a separate one.

## 7. Sanity check

```bash
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:e2e
```
