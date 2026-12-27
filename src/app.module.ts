import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";

import { AuthModule } from "@modules/auth/auth.module";
import { JwtAuthGuard } from "@modules/auth/infrastructure/http/guards/jwt-auth.guard";
import { PermissionsGuard } from "@modules/permissions/infrastructure/http/guards/permissions.guard";
import { PermissionsModule } from "@modules/permissions/permissions.module";
import { UsersModule } from "@modules/users/users.module";
import appConfig from "@shared/config/app.config";
import authConfig from "@shared/config/auth.config";
import databaseConfig from "@shared/config/database.config";
import { validateEnv } from "@shared/config/env.validation";
import httpConfig from "@shared/config/http.config";
import redisConfig from "@shared/config/redis.config";
import { CacheModule } from "@shared/infrastructure/cache/cache.module";
import { DatabaseModule } from "@shared/infrastructure/database/database.module";
import { HealthModule } from "@shared/infrastructure/health/health.module";
import { buildThrottlerOptions } from "@shared/infrastructure/http/throttler.config";
import { LoggingModule } from "@shared/infrastructure/logging/logging.module";
import { QueueModule } from "@shared/infrastructure/queue/queue.module";

import { AppController } from "./app.controller";
import { AppService } from "./app.service";

@Module({
  imports: [
    UsersModule,
    AuthModule,
    PermissionsModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, authConfig, httpConfig, redisConfig],
      validate: validateEnv,
      validationOptions: {
        abortEarly: false,
      },
    }),
    ThrottlerModule.forRootAsync({ inject: [ConfigService], useFactory: buildThrottlerOptions }),
    LoggingModule,
    DatabaseModule,
    CacheModule,
    QueueModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // The order matters: the rate limit runs before any check of tokens and permissions.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
