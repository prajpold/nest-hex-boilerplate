import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import { Logger } from "nestjs-pino";
import { HttpLogger } from "pino-http";

import { PROBE_PATHS } from "@shared/infrastructure/health/probe-paths";
import { REQUEST_LOGGER } from "@shared/infrastructure/logging/logging.tokens";

import { ProblemDetailsFilter } from "./filters/problem-details.filter";
import { ResponseEnvelopeInterceptor } from "./interceptors/response-envelope.interceptor";
import { setupSwagger } from "./swagger.setup";

/** The whole HTTP setup of the application. main.ts and the e2e tests share it. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  const apiPrefix = config.getOrThrow<string>("app.apiPrefix");

  app.useLogger(app.get(Logger));
  // First, so that every request has an id and a log entry, also when a later middleware rejects it.
  app.use(app.get<HttpLogger>(REQUEST_LOGGER, { strict: false }));

  // The number of proxies in front of the app decides which X-Forwarded-For entry is the client.
  app.set("trust proxy", config.getOrThrow<number>("http.trustProxyHops"));
  app.use(
    helmet({
      contentSecurityPolicy: {
        // Without TLS this directive would make browsers load the Swagger assets over HTTPS and fail.
        directives: { upgradeInsecureRequests: null },
      },
    }),
  );
  app.enableCors({ origin: config.getOrThrow<string[]>("http.corsOrigins") });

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
