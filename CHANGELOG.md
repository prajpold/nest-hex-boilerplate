# Changelog

## 1.0.0 (2026-12-27)


### ⚠ BREAKING CHANGES

* the application does not start without REDIS_HOST. REDIS_PORT (6379) and REDIS_PASSWORD (empty) are optional.
* the refresh token is an opaque string, login returns 200 instead of 201, and an invalid token lifetime stops the start of the app.
* data.id of POST /users is a string. An invalid id or invalid page and limit values return 400, and limit is at most 100.
* GET /users/:id, GET /api, the probes and all errors change their shape. Errors are application/json instead of application/problem+json.
* wrong credentials return 401 and a duplicate email 409.
* registration needs the new role user, so existing databases need npm run seed:run. Someone must grant viewer or admin on purpose.
* GET /health is removed. Use GET /livez or GET /readyz.

### Features

* add a shared cache behind a port ([068a8fa](https://github.com/prajpold/nest-hex-boilerplate/commit/068a8faf3cfa0b48b8010ebba8cb779697858ca4))
* add app service to docker-compose, wire full stack together ([163ac7c](https://github.com/prajpold/nest-hex-boilerplate/commit/163ac7cdf4aafa44e37cd576bc3c14960fcb2551))
* add background jobs based on BullMQ ([aefef7e](https://github.com/prajpold/nest-hex-boilerplate/commit/aefef7e7fa071199268cfb6eabe3c40c01e2d07b))
* add the cache port, its Redis adapter and tests ([50226a8](https://github.com/prajpold/nest-hex-boilerplate/commit/50226a823aaafb3133d0bf084e4902212dce47e8))
* add token refresh and logout ([71bd939](https://github.com/prajpold/nest-hex-boilerplate/commit/71bd939f187040f952f3cada30d4aafdd4884cbc))
* assign default 'viewer' role automatically on user registration ([df2706a](https://github.com/prajpold/nest-hex-boilerplate/commit/df2706af56c6abac53fcbfb0a04326228efaa5b0))
* auth module with JWT login, access + refresh tokens ([92fc156](https://github.com/prajpold/nest-hex-boilerplate/commit/92fc1561ebdb39992bd5e3d9f47973682bfe9b23))
* env config with namespaced configs and Zod validation ([3cb62d9](https://github.com/prajpold/nest-hex-boilerplate/commit/3cb62d9d23e14da25d9f385a6ca9a30c96344c4a))
* get-user-by-id and list-users queries with generic api response ([4bc2873](https://github.com/prajpold/nest-hex-boilerplate/commit/4bc2873ea67696c8f3749e2c8524d2ba154db63d))
* global RFC 9457 problem details exception filter ([dd8a7f7](https://github.com/prajpold/nest-hex-boilerplate/commit/dd8a7f790f4e9eccf444189da1ff8a9c861abab2))
* health check endpoint via @nestjs/terminus (database connectivity) ([7a9d72a](https://github.com/prajpold/nest-hex-boilerplate/commit/7a9d72a3fc94cd9f63839e779e632ff2af391ffc))
* introduce shared UUID v7 entity ID value object ([b4b78bb](https://github.com/prajpold/nest-hex-boilerplate/commit/b4b78bbaa99f25afd0b3a5627cbb736ed83001d2))
* JWT + RBAC guards, @Public/@RequirePermissions/@CurrentUser decorators ([43c7294](https://github.com/prajpold/nest-hex-boilerplate/commit/43c72948ac7c235e5c0173cfa10761ecc31a6389))
* let users read their own account ([96c3c28](https://github.com/prajpold/nest-hex-boilerplate/commit/96c3c28f7b90e5a7af8dd68b622fd6910a403a1e))
* log requests as JSON with a request id ([790a2d6](https://github.com/prajpold/nest-hex-boilerplate/commit/790a2d6942f1bebd0b73616ad06807c7c4fd00a1))
* permissions module - RBAC model (roles, permissions, many-to-many) with resource:action convention ([e05da35](https://github.com/prajpold/nest-hex-boilerplate/commit/e05da35a69d6e9c79f19c3f6fa9deb0077d3dfac))
* protect the HTTP interface with rate limits, CORS and helmet ([d876085](https://github.com/prajpold/nest-hex-boilerplate/commit/d876085e8932b395497d0a94ddedd8b46b943788))
* register user command, handler, and bcrypt password hasher adapter ([3fc2a74](https://github.com/prajpold/nest-hex-boilerplate/commit/3fc2a741ff805440f66039719d5c1dace421653e))
* renamed user to users, created infrastructure layer and fixed seeds and migrations ([253972c](https://github.com/prajpold/nest-hex-boilerplate/commit/253972c8df65e704a727c68a593c595d64c8cf27))
* replace the health route with liveness and readiness probes ([6867b62](https://github.com/prajpold/nest-hex-boilerplate/commit/6867b62b709dc6086b1b91de6ddde8774a7c5c77))
* require and validate the Redis connection settings ([e0712e8](https://github.com/prajpold/nest-hex-boilerplate/commit/e0712e85849c485c92e4c923bb17e1c4c1e95ba7))
* return all responses in one envelope ([b7e0769](https://github.com/prajpold/nest-hex-boilerplate/commit/b7e07692c0d44ed7895389cd88218e194934e5f3))
* swagger documentation with bearer auth ([6b62c00](https://github.com/prajpold/nest-hex-boilerplate/commit/6b62c00e2617d2be06a7317466b378d3ebe7a6aa))
* typeorm datasource config for runtime and CLI ([5892e7d](https://github.com/prajpold/nest-hex-boilerplate/commit/5892e7df53715f9f2c5b81d65ac207646afb1b32))
* user domain layer (aggregate, value objects, events, repository port) ([850be75](https://github.com/prajpold/nest-hex-boilerplate/commit/850be7527c22b929715f16bf30d6a746b944a25f))


### Bug Fixes

* coverage config ([f43ae80](https://github.com/prajpold/nest-hex-boilerplate/commit/f43ae802a72ce3a7f9428309f789a5e5eb031609))
* hide through the login time whether an account exists ([985f9c1](https://github.com/prajpold/nest-hex-boilerplate/commit/985f9c1c3eba2b14b79e0ec58e8b293ddd422904))
* issue opaque refresh tokens with the configured lifetime ([fe4cd17](https://github.com/prajpold/nest-hex-boilerplate/commit/fe4cd17c9b7a39b090a5e743e72fa10c1c246c7e))
* keep the status of client errors raised by the body parser ([c04f267](https://github.com/prajpold/nest-hex-boilerplate/commit/c04f2678f5ab3ffe84c61082d7e49695286777a1))
* make seeding repeatable and ordered across modules ([02627c6](https://github.com/prajpold/nest-hex-boilerplate/commit/02627c68c541b65bb3471334dd15da0f48104361))
* publish Redis from Compose only on the loopback address ([3d70e6e](https://github.com/prajpold/nest-hex-boilerplate/commit/3d70e6e7e19004f60f6faa9c2ad26bbed7d06815))
* register the user and the role in one transaction ([306c254](https://github.com/prajpold/nest-hex-boilerplate/commit/306c25467311ff267829bee6533c4c9cd8d1ff4d))
* remove artifact ([686c108](https://github.com/prajpold/nest-hex-boilerplate/commit/686c108cbaa3c83e1e6be33ff79c563a227e3a12))
* remove obsolete entry in tsconfig ([760efb9](https://github.com/prajpold/nest-hex-boilerplate/commit/760efb9c13de9a473b35567dd3fc1af6856dbedd))
* remove obsolete package ([a99dafc](https://github.com/prajpold/nest-hex-boilerplate/commit/a99dafce2bee81e3d39cb78ce2e37b1f7d599539))
* return a status that matches the kind of a domain error ([f09f044](https://github.com/prajpold/nest-hex-boilerplate/commit/f09f04483522cd22cd561b1af29c8db84e89914b))
* stop giving new users access to all users ([4883e52](https://github.com/prajpold/nest-hex-boilerplate/commit/4883e52f65a383ffa218038830fd5634f5102919))
* stop the workers of all modules at once on shutdown ([d5456b2](https://github.com/prajpold/nest-hex-boilerplate/commit/d5456b2104e280b5ab23aded2531368fff7c908a))
* tsconfig - node types, linter, swcrc added ([cc750cc](https://github.com/prajpold/nest-hex-boilerplate/commit/cc750cc525abc1e34b7f786e9540ea45b710b3b1))
* tsconfigpaths dep replaced ([e020da9](https://github.com/prajpold/nest-hex-boilerplate/commit/e020da9fa0c1bef135c79b437d19bd0ca41ec0d7))
* user dto and factory ([31b5b0d](https://github.com/prajpold/nest-hex-boilerplate/commit/31b5b0dac0a23994e1862f82e8af54bce081d953))
* validate ids and pagination and return the user id as a string ([58bf5f0](https://github.com/prajpold/nest-hex-boilerplate/commit/58bf5f0d018fc2e5e60cc06c00b80f1731fa866c))
