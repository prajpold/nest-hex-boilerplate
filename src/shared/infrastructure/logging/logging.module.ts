import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { DestinationStream, destination } from "pino";
import { HttpLogger } from "pino-http";

import { LOG_DESTINATION, REQUEST_LOGGER } from "./logging.tokens";
import { createRequestLogger } from "./request-logger";

@Module({
  providers: [
    { provide: LOG_DESTINATION, useFactory: () => destination(1) },
    {
      provide: REQUEST_LOGGER,
      inject: [ConfigService, LOG_DESTINATION],
      useFactory: (config: ConfigService, stream: DestinationStream) =>
        createRequestLogger(config.getOrThrow<string>("app.logLevel"), stream),
    },
  ],
  exports: [REQUEST_LOGGER],
})
class RequestLoggerModule {}

/**
 * configureApp mounts the request logger before everything else, so requests that never reach a
 * Nest route, for example with an invalid JSON body, have an id and a log entry too. nestjs-pino
 * would mount it only on the routes, so it uses this logger instead of its own (useExisting).
 */
@Module({
  imports: [
    RequestLoggerModule,
    LoggerModule.forRootAsync({
      imports: [RequestLoggerModule],
      inject: [REQUEST_LOGGER],
      useFactory: ({ logger }: HttpLogger) => ({ pinoHttp: { logger }, useExisting: true }),
    }),
  ],
})
export class LoggingModule {}
