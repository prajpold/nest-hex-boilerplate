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
- [ ] To cache data or to run work outside of a request, see sections 8 and 9.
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
- [ ] e2e tests in `test/`, run against the real (Compose) Postgres and Redis. Create the app with `createTestApp()` from `test/support/test-app.ts`. It deletes the users and refresh tokens of the configured database, so use a separate one.

## 7. Sanity check

```bash
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:e2e
```

## 8. Caching (optional)

Inject the `Cache` port through `CACHE` in a query handler. Read first, and on a miss load the data and store it with a lifetime in seconds. The cache never throws: when Redis is down, every read is a miss.

```ts
// application/queries/get-user-by-id/get-user-by-id.handler.ts
import { Inject } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { UserDto } from "@modules/users/application/dto/user.dto";
import { userCacheKey } from "@modules/users/application/user-cache-key";
import { UserNotFoundError } from "@modules/users/domain/errors/user-not-found.error";
import { type UserRepository } from "@modules/users/domain/ports/user.repository";
import { USER_REPOSITORY } from "@modules/users/users.tokens";
import { CACHE, type Cache } from "@shared/application/ports/cache.port";

import { GetUserByIdQuery } from "./get-user-by-id.query";

const TTL_SECONDS = 60;

@QueryHandler(GetUserByIdQuery)
export class GetUserByIdHandler implements IQueryHandler<GetUserByIdQuery> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    @Inject(CACHE) private readonly cache: Cache,
  ) {}

  async execute({ userId }: GetUserByIdQuery): Promise<UserDto> {
    const cached = await this.cache.get<UserDto>(userCacheKey(userId));
    if (cached !== undefined) {
      return cached;
    }

    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UserNotFoundError(userId);
    }

    const dto = UserDto.fromDomain(user);
    await this.cache.set(userCacheKey(userId), dto, TTL_SECONDS);
    return dto;
  }
}
```

Keep the key in one place, and delete the entry in every handler that changes the data, after the change is stored:

```ts
// application/user-cache-key.ts
export const userCacheKey = (userId: string): string => `users:${userId}`;
```

```ts
// application/commands/deactivate-user/deactivate-user.handler.ts
import { Inject } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";

import { userCacheKey } from "@modules/users/application/user-cache-key";
import { UserNotFoundError } from "@modules/users/domain/errors/user-not-found.error";
import { type UserRepository } from "@modules/users/domain/ports/user.repository";
import { USER_REPOSITORY } from "@modules/users/users.tokens";
import { CACHE, type Cache } from "@shared/application/ports/cache.port";

import { DeactivateUserCommand } from "./deactivate-user.command";

@CommandHandler(DeactivateUserCommand)
export class DeactivateUserHandler implements ICommandHandler<DeactivateUserCommand> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    @Inject(CACHE) private readonly cache: Cache,
  ) {}

  async execute({ userId }: DeactivateUserCommand): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UserNotFoundError(userId);
    }

    user.deactivate();
    await this.userRepository.save(user);
    await this.cache.delete(userCacheKey(userId));
  }
}
```

- Values are stored as JSON: a `Date` comes back as a string and a class instance as a plain object. Cache DTOs, not aggregates.
- An old value can stay until its lifetime ends, for example when the delete fails. Choose the lifetime with this in mind.

## 9. Background jobs (optional)

The use case knows only a port named after what it needs. The adapter adds a BullMQ job, and a processor runs a command when a worker takes the job.

```ts
// application/ports/welcome-email-scheduler.port.ts
export interface WelcomeEmailSchedulerPort {
  schedule(userId: string): Promise<void>;
}
```

```ts
// infrastructure/queue/bullmq-welcome-email-scheduler.adapter.ts
import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger } from "@nestjs/common";
import { Queue } from "bullmq";

import { WelcomeEmailSchedulerPort } from "@modules/users/application/ports/welcome-email-scheduler.port";
import { describeError } from "@shared/infrastructure/redis/describe-error";

export const WELCOME_EMAIL_QUEUE = "welcome-email";

export interface WelcomeEmailJobData {
  userId: string;
}

@Injectable()
export class BullMqWelcomeEmailScheduler implements WelcomeEmailSchedulerPort {
  private readonly logger = new Logger(BullMqWelcomeEmailScheduler.name);

  constructor(
    @InjectQueue(WELCOME_EMAIL_QUEUE) private readonly queue: Queue<WelcomeEmailJobData>,
  ) {
    // Without a listener BullMQ prints connection errors to the console.
    queue.on("error", (error) => this.logger.error(`Queue error: ${describeError(error)}`));
  }

  async schedule(userId: string): Promise<void> {
    await this.queue.add("send", { userId });
  }
}
```

```ts
// infrastructure/queue/welcome-email.processor.ts
import { Processor } from "@nestjs/bullmq";
import { CommandBus } from "@nestjs/cqrs";
import { Job } from "bullmq";

import { SendWelcomeEmailCommand } from "@modules/users/application/commands/send-welcome-email/send-welcome-email.command";
import { JobProcessor } from "@shared/infrastructure/queue/job-processor.base";

import {
  WELCOME_EMAIL_QUEUE,
  type WelcomeEmailJobData,
} from "./bullmq-welcome-email-scheduler.adapter";

@Processor(WELCOME_EMAIL_QUEUE)
export class WelcomeEmailProcessor extends JobProcessor {
  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<WelcomeEmailJobData>): Promise<void> {
    await this.commandBus.execute(new SendWelcomeEmailCommand(job.data.userId));
  }
}
```

Register the queue, the adapter and the processor in the module. `WELCOME_EMAIL_SCHEDULER` is a `Symbol` in `<name>.tokens.ts`, like for every other port:

```ts
// users.module.ts
@Module({
  imports: [CqrsModule, BullModule.registerQueue({ name: WELCOME_EMAIL_QUEUE })],
  providers: [
    SendWelcomeEmailHandler,
    WelcomeEmailProcessor,
    { provide: WELCOME_EMAIL_SCHEDULER, useClass: BullMqWelcomeEmailScheduler },
  ],
})
export class UsersModule {}
```

`JobProcessor` logs failed attempts and finishes the running jobs before the app stops. The default job options (3 attempts, removal of finished jobs) are in `QueueModule`. Override them in `registerQueue` or in `queue.add`.

- **Add jobs after the transaction commits**, so after `transactionRunner.run()`, never inside it. Otherwise a worker can start before the data is visible, or run for data that was rolled back. When the process stops between the commit and adding the job, the job is lost.
- **Make jobs safe to repeat.** A job runs again after a failure, and also when a worker stops in the middle of it.
- **Put no secrets in the job data**, and no more personal data than needed. It stays in Redis in plain text for up to 7 days after a failure. Pass ids and load the rest in the command. The message of an error is logged and stored too.
- **Adding a job waits when Redis is down**, and so does the request that adds it. When the connection does not come back within about 4 minutes, `queue.add` can reject with `MaxRetriesPerRequestError`. The transaction is already committed then, so decide in the caller whether to log the error or to report it.
- Workers share the process with the API, so a CPU-heavy job slows down requests.
