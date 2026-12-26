import { ConfigService } from "@nestjs/config";
import { NestExpressApplication } from "@nestjs/platform-express";
import { Test, TestingModuleBuilder } from "@nestjs/testing";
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
  close: () => Promise<void>;
}

interface TestAppOptions {
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
}

/**
 * Starts the application with the same HTTP setup as main.ts on the migrated database from the
 * environment. It deletes the users and refresh tokens of this database.
 */
export async function createTestApp({ override }: TestAppOptions = {}): Promise<TestApp> {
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

  await new RolesPermissionsSeeder().run(dataSource);
  await cleanDatabase();

  return {
    app,
    dataSource,
    http: () => request(app.getHttpServer()),
    cleanDatabase,
    grantRole,
    close: () => app.close(),
  };
}
