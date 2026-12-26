import { ConfigService } from "@nestjs/config";
import { NestExpressApplication } from "@nestjs/platform-express";
import { Test, TestingModuleBuilder } from "@nestjs/testing";
import { ThrottlerStorage } from "@nestjs/throttler";
import { TypeOrmModuleOptions } from "@nestjs/typeorm";
import request from "supertest";
import { DataSource } from "typeorm";

import { AppModule } from "~/src/app.module";

import { RolesPermissionsSeeder } from "@modules/permissions/infrastructure/persistence/seeds/01-roles-permissions.seeder";
import { buildTypeOrmOptions } from "@shared/infrastructure/database/typeorm.config";
import { configureApp } from "@shared/infrastructure/http/configure-app";

export interface TestApp {
  app: NestExpressApplication;
  dataSource: DataSource;
  http: () => ReturnType<typeof request>;
  /** Deletes all users and refresh tokens. The roles and permissions stay. */
  cleanDatabase: () => Promise<void>;
  grantRole: (userId: string, roleName: string) => Promise<void>;
  /** Registers a user through the API, optionally grants a role, and logs in. */
  createUser: (email: string, roleName?: string) => Promise<TestUser>;
  close: () => Promise<void>;
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  accessToken: string;
}

interface TestAppOptions {
  /** Keeps the real rate limits. By default nothing is counted, so tests can send many requests. */
  rateLimits?: boolean;
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
}

const countlessStorage: ThrottlerStorage = {
  increment: () =>
    Promise.resolve({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }),
};

/**
 * Starts the application with the same HTTP setup as main.ts on the migrated database from the
 * environment. It deletes the users and refresh tokens of this database.
 */
export async function createTestApp({
  rateLimits = false,
  override,
}: TestAppOptions = {}): Promise<TestApp> {
  const builder = Test.createTestingModule({ imports: [AppModule] })
    // Entity globs make TypeORM load the .ts files with the plain Node.js loader, outside Vitest,
    // which cannot parse decorators. The entities registered by the modules are the same classes.
    .overrideProvider("TypeOrmModuleOptions")
    .useFactory({
      inject: [ConfigService],
      factory: (config: ConfigService): TypeOrmModuleOptions => ({
        ...buildTypeOrmOptions(config),
        entities: [],
        migrations: [],
        autoLoadEntities: true,
        retryAttempts: 0,
      }),
    });

  if (!rateLimits) {
    builder.overrideProvider(ThrottlerStorage).useValue(countlessStorage);
  }

  const moduleRef = await (override?.(builder) ?? builder).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  const dataSource = app.get(DataSource);

  const cleanDatabase = async (): Promise<void> => {
    await dataSource.query(`DELETE FROM "refresh_tokens"`);
    await dataSource.query(`DELETE FROM "users"`);
  };

  const grantRole = async (userId: string, roleName: string): Promise<void> => {
    const granted: unknown[] = await dataSource.query(
      `INSERT INTO "user_roles" ("user_id", "role_id")
       SELECT $1, "id" FROM "roles" WHERE "name" = $2 RETURNING "role_id"`,
      [userId, roleName],
    );

    if (granted.length !== 1) {
      throw new Error(`Role "${roleName}" not found`);
    }
  };

  const http = () => request(app.getHttpServer());

  const createUser = async (email: string, roleName?: string): Promise<TestUser> => {
    const password = "password123";
    const registration = await http().post("/api/users").send({ email, password }).expect(201);
    const id: string = registration.body.data.id;

    if (roleName) {
      await grantRole(id, roleName);
    }

    const login = await http().post("/api/auth/login").send({ email, password }).expect(200);

    return { id, email, password, accessToken: login.body.data.accessToken };
  };

  await new RolesPermissionsSeeder().run(dataSource);
  await cleanDatabase();

  return {
    app,
    dataSource,
    http,
    cleanDatabase,
    grantRole,
    createUser,
    close: () => app.close(),
  };
}
