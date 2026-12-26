import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { PROBE_PATHS } from "@shared/infrastructure/health/probe-paths";

import { ProblemDetailsFilter } from "./filters/problem-details.filter";
import { ResponseEnvelopeInterceptor } from "./interceptors/response-envelope.interceptor";
import { setupSwagger } from "./swagger.setup";

/** The whole HTTP setup of the application. main.ts and the e2e tests share it. */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const apiPrefix = config.getOrThrow<string>("app.apiPrefix");

  app.setGlobalPrefix(apiPrefix, { exclude: PROBE_PATHS });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();

  if (config.get<string>("app.env") !== "production") {
    setupSwagger(app, apiPrefix);
  }
}
